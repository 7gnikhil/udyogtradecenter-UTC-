import {
  inventory,
  validateOperation,
  books,
  matchCSV,
  forecast,
  accounts,
} from "./operations.ts";
import assert from "node:assert/strict";
const row = (kind, data) => ({
  id: crypto.randomUUID(),
  kind,
  data: { Date: "2026-01-03", ...data },
});
const raw = row("Inventory", { SKU: "R", Opening: "10", Cost: "5" }),
  finished = row("Inventory", { SKU: "F", Opening: "0", Cost: "12" });
const order = row("Manufacturing", {
  Order: "1",
  Material: "R",
  Product: "F",
  Consumed: "8",
  Produced: "3",
  Stage: "Completed",
});
const items = [raw, finished, order];
assert.deepEqual(
  inventory(items).map((r) => r.quantity),
  [2, 3],
);
assert.throws(() =>
  validateOperation(
    items,
    row("Stock movements", { SKU: "R", Direction: "Out", Quantity: "5" }),
    false,
  ),
);
assert.throws(() => validateOperation(items, raw, true));
assert.throws(() =>
  validateOperation(items, row("Inventory", { SKU: "F" }), false),
);
const { trial, profit } = books(
  [
    row("Invoices", { Number: "I", Customer: "ABC", GST: 18, Amount: 1000 }),
    row("Payments", { Invoice: "I", Amount: 500 }),
    row("Expenses", {
      Amount: 100,
      GST: 18,
      Credit: "Yes",
      Category: "Supplies",
    }),
    row("Journal", {
      Amount: "40",
      Debit: accounts[12],
      CreditAccount: accounts[0],
    }),
  ],
  "2026-01",
);
assert.equal(profit, 860);
assert.equal(
  trial.reduce((n, r) => n + r.Debit - r.Credit, 0),
  0,
);
assert.equal(trial.find((t) => t.Account.endsWith("ABC")).Debit, 680);
assert.equal(trial.find((t) => t.Account === accounts[0]).Debit, 342);
assert.deepEqual(
  matchCSV("date,reference,amount\n2026-01-01,ref,20\n2026-01-01,ref,20", [
    { date: "2026-01-01", ref: "ref", value: 20 },
  ]).map((x) => x.result),
  ["Matched", "Check statement"],
);
assert.equal(forecast([10, 20, 30]).prediction, 40);
assert.equal(forecast([20, 30]), null);
console.log(
  "Inventory, manufacturing, accounting, reconciliation and forecast checks passed",
);
