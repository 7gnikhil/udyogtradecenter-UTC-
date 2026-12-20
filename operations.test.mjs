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
import { validateDocs, lots, xmlVouchers } from "./operations.ts";
const line = {
  sku: "R",
  warehouse: "East",
  batch: "B1",
  expiry: "2030-01-01",
  qty: 4,
  price: 50,
};
const doc = (kind, Number, l = line) =>
  row(kind, {
    Lines: JSON.stringify([l]),
    Amount: String(l.qty * l.price),
    GST: "18",
    Number,
    Customer: "ABC",
    Reference: "INV1",
  });
const purchase = doc("Purchase bill", "BILL");
const sale = doc("Invoices", "INV1", { ...line, qty: 2 });
const returned = doc("Sales return", "RET", { ...line, qty: 1 });
const posted = [purchase, sale, returned];
validateDocs([raw], posted);
assert.equal(lots([raw, ...posted]).find((l) => l.warehouse === "East").qty, 3);
assert.throws(() =>
  validateDocs(
    [raw, ...posted],
    [doc("Sales return", "RET2", { ...line, qty: 2 })],
  ),
);
assert.throws(() =>
  validateDocs(
    [raw, purchase],
    [doc("Invoices", "S2", { ...line, expiry: "2023-01-01" })],
  ),
);
assert.throws(() =>
  validateDocs(
    [raw, purchase],
    [doc("Invoices", "S2", { ...line, warehouse: "West" })],
  ),
);
const transfer = doc("Transfer", "T", { ...line, qty: 2 });
transfer.data.Destination = "West";
assert.equal(inventory([raw, ...posted, transfer])[0].quantity, 13);
const ledger = books(posted, "2026-01");
assert.equal(ledger.profit, 50);
assert.equal(
  ledger.trial.reduce((s, x) => s + x.Debit - x.Credit, 0),
  0,
);
assert.match(xmlVouchers(ledger.lines), /ALLLEDGERENTRIES.LIST/);
console.log("Billing, lot controls, returns and voucher tests passed");
import { gstSummary } from "./model.ts";
assert.deepEqual(gstSummary(posted, "2026-01"), {
  input: 0,
  output: 9,
  payable: 9,
});
assert.deepEqual(
  gstSummary(
    [
      ...posted,
      row("Purchase bill", { Credit: "Yes", Amount: "100", GST: "5" }),
      row("Debit note", { Credit: "Yes", Amount: "20", GST: "5" }),
    ],
    "2026-01",
  ),
  { input: 4, output: 9, payable: 5 },
);
for (const kind of ["Sales order", "Delivery challan", "Purchase order"]) {
  const draft = doc(kind, "DR");
  assert.equal(inventory([raw, draft])[0].quantity, 10);
  assert.equal(books([draft], "2026-01").lines.length, 0);
}
