import { useState } from "react";
import { day, month, money, Row } from "../model";
import { rateFor, historyFor, schedule, estimate } from "../payroll";

export function Pay({
  d,
  rows,
  edit,
  save,
  busy,
}: {
  d: Row["data"];
  rows: Row[];
  edit: () => void;
  save: (v: Row["data"]) => void;
  busy: boolean;
}) {
  const [period, set] = useState(month());
  return (
    <>
      <header>
        <div>
          <h2>{d.Name}</h2>
          <p>{[d.Role, d.Department].filter(Boolean).join(" · ")}</p>
        </div>
        <button className="link" onClick={edit}>
          Edit details
        </button>
      </header>
      <p>
        Joined {d.Joining}
        {d.LastDay && " · Last day " + d.LastDay}
      </p>
      <label className="block my-4">
        Pay month
        <input
          className="mt-2"
          type="month"
          min={d.Joining.slice(0, 7)}
          value={period}
          onChange={(e) => {
            if (e.target.value) set(e.target.value);
          }}
        />
      </label>
      <PayMonth key={period} {...{ d, rows, period, save, busy }} />
    </>
  );
}
function PayMonth({
  d,
  rows,
  period,
  save,
  busy,
}: {
  d: Row["data"];
  rows: Row[];
  period: string;
  save: (v: Row["data"]) => void;
  busy: boolean;
}) {
  const rate = rateFor(d, period);
  const [salary, setSalary] = useState(String(rate.salary));
  const [ded, setDed] = useState(String(rate.deduction ?? ""));
  const [last, setLast] = useState(d.LastDay || "");
  const [days, setDays] = useState(schedule(d, period));
  const deduction = ded === "" ? null : Number(ded);
  const stats = estimate(
    { ...d, LastDay: last },
    rows,
    days,
    +salary,
    deduction,
  );
  const history = historyFor(d);
  const first = new Date(period + "-01");
  const length = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (
          last !== (d.LastDay || "") &&
          !confirm(
            last
              ? "Set " + last + " as the last working day for " + d.Name + "?"
              : "Restore " + d.Name + " to active employees?",
          )
        )
          return;
        if (+salary !== rate.salary || deduction !== rate.deduction)
          history[period] = { salary: +salary, deduction };
        const next = {
          ...d,
          LastDay: last,
          BaseSalary: d.BaseSalary ?? d.Salary,
          Rates: JSON.stringify(history),
          Calendar: JSON.stringify({
            ...JSON.parse(d.Calendar || "{}"),
            [period]: days,
          }),
        };
        save({ ...next, Salary: String(rateFor(next, month()).salary) });
      }}
    >
      <div className="roll-stats">
        {[
          ["Working days", days.length],
          ["Present", stats.present],
          ["Absent", stats.absent],
          ["Paid leave", stats.leave],
          ["Half-days", stats.half],
          ["Unmarked", stats.missing],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer text-violet-700">
          Edit working days
        </summary>
        <p>
          Selected dates count as working days. Sundays start off. Set holidays
          for this employee and month here.
        </p>
        <div className="grid grid-cols-7 gap-1 my-3 text-center">
          {Array.from("SMTWTFS", (s, i) => (
            <span key={i}>{s}</span>
          ))}
          {Array.from({ length }, (_, i) => {
            const date = period + "-" + String(i + 1).padStart(2, "0");
            return (
              <button
                type="button"
                key={date}
                aria-label={date}
                aria-pressed={days.includes(date)}
                className="justify-center rounded-lg h-10 aria-pressed:bg-violet-600 aria-pressed:text-white"
                style={{
                  gridColumn: i === 0 ? first.getUTCDay() + 1 : undefined,
                }}
                onClick={() =>
                  setDays(
                    days.includes(date)
                      ? days.filter((v) => v !== date)
                      : [...days, date],
                  )
                }
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </details>
      <label>
        Monthly salary (₹)
        <input
          required
          min="0"
          step=".01"
          type="number"
          value={salary}
          onChange={(e) => setSalary(e.target.value)}
        />
      </label>
      <label>
        Deduction per absent day (₹)
        <input
          type="number"
          min="0"
          step=".01"
          placeholder={"Automatic · " + money(stats.daily)}
          value={ded}
          onChange={(e) => setDed(e.target.value)}
        />
      </label>
      <p>
        Changes apply from {period} until the next saved rate. Leave blank for
        salary divided by working days. Half-days deduct half this rate.
      </p>
      <div className="rounded-xl bg-slate-50 p-4 my-4">
        <header>
          Base pay · {stats.eligible} eligible days<b>{money(stats.gross)}</b>
        </header>
        <header>
          Absence deduction<b>− {money(stats.loss)}</b>
        </header>
        <header className="mt-2">
          <b>Estimated pay</b>
          <h2>{money(stats.net)}</h2>
        </header>
        {!!stats.missing && (
          <p>
            {stats.missing} days still unmarked. No deductions for those days
            yet.
          </p>
        )}
        <p>
          Prorated for joining and leaving dates. Excludes taxes, PF and other
          adjustments.
        </p>
      </div>
      <details open={!!last}>
        <summary className="cursor-pointer">Employment status</summary>
        <label>
          Last working day
          <input
            type="date"
            min={d.Joining}
            max={day()}
            value={last}
            onChange={(e) => setLast(e.target.value)}
          />
        </label>
        <p>
          Set a date to move this employee to Former employees. Clear it to
          restore.
        </p>
      </details>
      <h3 className="mt-4 font-semibold">Salary history</h3>
      <p>Starting salary · {money(Number(d.BaseSalary ?? d.Salary) || 0)}</p>
      {Object.keys(history)
        .sort()
        .map((k) => {
          const diff = history[k].salary - rateFor(d, month(-1, k)).salary;
          return (
            <p key={k}>
              {k} · {money(history[k].salary)}{" "}
              {diff !== 0 && "(" + (diff > 0 ? "+" : "") + money(diff) + ")"} ·{" "}
              {history[k].deduction === null
                ? "Automatic"
                : money(history[k].deduction!)}{" "}
              per absence
            </p>
          );
        })}
      <footer>
        <button disabled={busy || !days.length} className="primary">
          {busy ? "Saving…" : "Save changes"}
        </button>
      </footer>
    </form>
  );
}
