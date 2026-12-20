import type { Row } from "./model";
type Rates = Record<string, { salary: number; deduction: number | null }>;
export const historyFor = (d: Row["data"]): Rates =>
  JSON.parse(d.Rates || "{}");
export function rateFor(d: Row["data"], period: string) {
  const history = historyFor(d);
  const key = Object.keys(history)
    .filter((k) => k <= period)
    .sort()
    .pop();
  return key
    ? history[key]
    : { salary: Number(d.BaseSalary ?? d.Salary) || 0, deduction: null };
}
export function schedule(d: Row["data"], period: string): string[] {
  const saved = JSON.parse(d.Calendar || "{}")[period];
  if (saved) return saved;
  return Array.from(
    { length: 31 },
    (_, i) => period + "-" + String(i + 1).padStart(2, "0"),
  ).filter((s) => {
    const date = new Date(s);
    return date.getUTCDay() !== 0 && date.toISOString().startsWith(period);
  });
}
export function estimate(
  d: Row["data"],
  rows: Row[],
  days: string[],
  salary: number,
  deduction: number | null,
) {
  const eligible = days.filter(
    (s) => s >= d.Joining && (!d.LastDay || s <= d.LastDay),
  );
  const marks = new Map(
    rows
      .filter((r) => r.data.Employee.toLowerCase() === d.Email.toLowerCase())
      .map((r) => [r.data.Date, r.data.Status]),
  );
  const count = (status: string) =>
    eligible.filter((s) => marks.get(s) === status).length;
  const present = count("Present"),
    absent = count("Absent"),
    leave = count("Leave"),
    half = count("Half-day");
  const daily = days.length ? salary / days.length : 0;
  const round = (v: number) => Math.round(v * 100) / 100;
  const gross = round(daily * eligible.length);
  const loss = Math.min(
    gross,
    round((deduction ?? daily) * (absent + half / 2)),
  );
  return {
    daily,
    gross,
    loss,
    net: round(gross - loss),
    present,
    absent,
    leave,
    half,
    eligible: eligible.length,
    missing: eligible.length - present - absent - leave - half,
  };
}

export function payslip(net: number, inputs: Record<string, string>) {
  const value = (k: string) => Number(inputs[k] || 0);
  const pf = Math.round((value("PF wages") * value("PF rate")) / 100);
  const esi = Math.ceil((value("ESI wages") * value("ESI rate")) / 100);
  const tds = value("TDS");
  const extra = value("Other deductions");
  const bonus = value("Allowance");
  const takeHome =
    Math.round((net + bonus - pf - esi - tds - extra) * 100) / 100;
  return { pf, esi, tds, extra, bonus, takeHome };
}
