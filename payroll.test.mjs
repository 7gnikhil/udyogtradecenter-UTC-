import assert from "node:assert/strict";
import { estimate, rateFor, schedule } from "./payroll.ts";
const d = {
  Email: "staff@example.org",
  Joining: "2024-01-01",
  Salary: "26000",
};
const days = schedule(d, "2024-02");
assert.equal(days.length, 25);
const rows = ["Present", "Absent", "Half-day", "Leave"].map((Status, i) => ({
  data: { Employee: d.Email, Date: days[i], Status },
}));
assert.deepEqual(estimate(d, rows, days, 25000, null), {
  gross: 25000,
  daily: 1000,
  loss: 1500,
  net: 23500,
  present: 1,
  absent: 1,
  half: 1,
  leave: 1,
  eligible: 25,
  missing: 21,
});
assert.equal(estimate(d, rows, days, 25000, 200).net, 24700);
assert.equal(
  estimate({ ...d, Joining: days[1], LastDay: days[3] }, rows, days, 25000, 0)
    .net,
  3000,
);
assert.equal(estimate(d, rows, days, 25000, 999999).net, 0);
const revised = {
  ...d,
  Rates: JSON.stringify({
    "2024-03": { salary: 30000, deduction: null },
    "2024-06": { salary: 29000, deduction: 450 },
  }),
};
assert.deepEqual(
  ["2024-02", "2024-05", "2024-07"].map((m) => rateFor(revised, m).salary),
  [26000, 30000, 29000],
);
console.log("Payroll checks passed");
import { payslip } from "./payroll.ts";
assert.equal(
  payslip(22000, {
    "PF wages": "15000",
    "PF rate": "12",
    "ESI wages": "20001",
    "ESI rate": "0.75",
    TDS: "300",
    Allowance: "500",
  }).takeHome,
  20249,
);
