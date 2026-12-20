import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  IndianRupee,
  ReceiptText,
  Users,
  Wallet,
} from "./icons";
import { useState } from "react";

import {
  gstSummary,
  Row,
  month,
  day,
  money,
  statuses,
  tax,
  total,
} from "../model";
const colors = ["#7054ed", "#35bda6", "#f7aa41", "#f2778d"];
export function Dashboard({
  rows,
  go,
  period,
  analytics,
  edit,
}: {
  rows: Row[];
  go: (k: string) => void;
  period: string;
  analytics: boolean;
  edit: (r: Row) => void;
}) {
  const [range, set] = useState(12);
  const list = (kind: string) => rows.filter((r) => r.kind === kind);
  const rawSum = (
    kind: string,
    m: string,
    fn = (d: Row["data"]) => +d.Amount,
  ) =>
    list(kind).reduce(
      (n, { data: d }) => n + (d.Date?.startsWith(m) ? fn(d) : 0),
      0,
    );
  const sum = (kind: string, m: string, fn?: (d: Row["data"]) => number) =>
    rawSum(kind, m, fn) -
    (kind === "Invoices"
      ? rawSum("Sales return", m, fn) + rawSum("Credit note", m, fn)
      : 0);
  const series = (k: string) =>
    Array.from({ length: 12 }, (_, i) => sum(k, month(i - 11, period)));
  const sales = series("Invoices"),
    expenses = series("Expenses");
  const dues = Array.from({ length: 12 }, (_, i) => {
    const end = month(i - 11, period);
    return list("Invoices")
      .filter((r) => r.data.Date.slice(0, 7) <= end)
      .reduce(
        (n, r) =>
          n +
          Math.max(
            0,
            total(r.data) -
              rows
                .filter(
                  (x) =>
                    ["Sales return", "Credit note"].includes(x.kind) &&
                    x.data.Reference === r.data.Number &&
                    x.data.Date.slice(0, 7) <= end,
                )
                .reduce((n, x) => n + total(x.data), 0) -
              list("Payments")
                .filter(
                  (p) =>
                    p.data.Invoice === r.data.Number &&
                    p.data.Date.slice(0, 7) <= end,
                )
                .reduce((a, p) => a + +p.data.Amount, 0),
          ),
        0,
      );
  });
  const staff = list("Employees").filter(
      (r) => !r.data.LastDay && r.data.Joining <= day(),
    ).length,
    att = list("Attendance").filter((r) => r.data.Date === day()),
    present = att.filter((r) => r.data.Status === "Present").length;
  const enq = list("Enquiries").filter((r) =>
    day(new Date(r.created_at)).startsWith(period),
  );
  let end = 0;
  const parts = statuses.map((s, i) => {
    let count = enq.filter((r) => r.data.Status === s).length,
      start = end;
    end += (count * 100) / (enq.length || 1);
    return { s, count, fill: colors[i] + " " + start + "% " + end + "%" };
  });
  const max =
    Math.ceil(
      Math.max(5, ...sales.slice(-range), ...expenses.slice(-range)) /
        5 /
        10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, ...sales))) - 1),
    ) *
    5 *
    10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, ...sales))) - 1);
  const fmt = (v: number) =>
    v >= 100000
      ? "₹" + +(v / 100000).toFixed(2) + "L"
      : v >= 1000
        ? "₹" + +(v / 1000).toFixed(1) + "k"
        : money(v);
  const tops = Array.from(new Set(list("Invoices").map((r) => r.data.Customer)))
    .map((name) => ({
      name,
      n: sum("Invoices", period, (d) => (d.Customer === name ? +d.Amount : 0)),
    }))
    .sort((a, b) => b.n - a.n)
    .filter((a) => a.n);
  return (
    <>
      <div className="cards">
        {[
          "Total sales",
          "Total expenses",
          "Outstanding dues",
          "Attendance today",
        ].map((label, i) => {
          const Icon = [IndianRupee, Wallet, ReceiptText, Users][i],
            color = [colors[0], colors[2], "#4483f6", colors[1]][i],
            data = [sales, expenses, dues][i] || [],
            v = data[11],
            delta = data[10] ? (v / data[10] - 1) * 100 : 0,
            Arrow = delta >= 0 ? ArrowUpRight : ArrowDownRight;
          const history =
            i === 3
              ? Array.from(
                  { length: 12 },
                  (_, j) =>
                    list("Attendance").filter(
                      (r) =>
                        r.data.Date ===
                          day(new Date(Date.now() - (11 - j) * 86400000)) &&
                        r.data.Status === "Present",
                    ).length,
                )
              : data;
          const path = history
            .map((y, x) =>
              [x * 8, 31 - (y * 26) / Math.max(...history, 1)].join(","),
            )
            .join(" ");
          return (
            <button
              className="panel metric"
              key={label}
              onClick={() =>
                go(["Invoices", "Expenses", "Invoices", "Attendance"][i])
              }
            >
              <div>
                <i style={{ background: color + "18", color }}>
                  <Icon size={19} />
                </i>
                {label}
              </div>
              <strong>
                {i === 3 ? (
                  <>
                    {present}
                    <small> / {staff}</small>
                  </>
                ) : (
                  money(v)
                )}
              </strong>
              <footer>
                {i === 3 ? (
                  <span className="good">
                    {staff ? Math.round((present / staff) * 100) : 0}% present
                  </span>
                ) : (
                  <>
                    <span
                      className={(i ? delta <= 0 : delta >= 0) ? "good" : "bad"}
                    >
                      <Arrow size={14} />
                      {Math.abs(delta).toFixed(1)}%
                    </span>{" "}
                    vs last month
                  </>
                )}
              </footer>
              {i !== 3 && (
                <svg className="spark" viewBox="0 0 90 36">
                  <defs>
                    <linearGradient id={"g" + i} x2="0" y2="1">
                      <stop stopColor={color} stopOpacity=".25" />
                      <stop offset="1" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points={"0,36 " + path + " 88,36"}
                    fill={"url(#g" + i + ")"}
                  />
                  <polyline
                    points={path}
                    stroke={color}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
              )}
              {i === 3 && (
                <div
                  className="ring"
                  style={{
                    background:
                      "conic-gradient(" +
                      color +
                      " " +
                      (present * 100) / (staff || 1) +
                      "%,#e6f7f4 0)",
                  }}
                >
                  <Users size={20} color={color} />
                </div>
              )}
            </button>
          );
        })}
      </div>
      <div className="columns">
        <section className="panel">
          <header>
            <h2>Sales vs expenses</h2>
            <label className="select">
              Last {range} months <ChevronDown />
              <select
                aria-label="Chart range"
                value={range}
                onChange={(e) => set(+e.target.value)}
              >
                {[3, 6, 12].map((n) => (
                  <option value={n} key={n}>
                    Last {n} months
                  </option>
                ))}
              </select>
            </label>
          </header>
          <div className="legend">
            <b /> Sales <b style={{ background: colors[1] }} /> Expenses
          </div>
          <div className="plot">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="tick" key={i} style={{ top: i * 20 + "%" }}>
                <span>{fmt((max * (5 - i)) / 5)}</span>
              </div>
            ))}
            {sales.map((v, i) => {
              const label = new Date(
                month(i - 11, period) + "-10",
              ).toLocaleString("en", { month: "short" });
              return (
                i >= 12 - range && (
                  <div className="bar" key={i} tabIndex={0}>
                    <div style={{ height: (v / max) * 100 + "%" }} />
                    <div style={{ height: (expenses[i] / max) * 100 + "%" }} />
                    <span>{label}</span>
                    <aside>
                      {label} sales {money(v)}
                      <br />
                      Expenses {money(expenses[i])}
                    </aside>
                  </div>
                )
              );
            })}
          </div>
        </section>
        <section className="panel">
          <header>
            <h2>Enquiry overview</h2>
            <button aria-label="Enquiries" onClick={() => go("Enquiries")}>
              <ArrowUpRight />
            </button>
          </header>
          <div
            className="donut"
            style={{
              background: enq.length
                ? "conic-gradient(" + parts.map((p) => p.fill).join(",") + ")"
                : "#eee",
            }}
          >
            <div>
              <strong>{enq.length}</strong>Total enquiries
            </div>
          </div>
          <div className="parts">
            {parts.map(({ s, count }, i) => (
              <div key={s}>
                <b style={{ background: colors[i] }} />
                {s}
                <em>{count}</em>
              </div>
            ))}
          </div>
        </section>
        <section className="panel recent">
          <header>
            <h2>{analytics ? "Top customers" : "Recent enquiries"}</h2>
            <button
              className="link"
              onClick={() => go(analytics ? "Invoices" : "Enquiries")}
            >
              View all <ArrowRight />
            </button>
          </header>
          {analytics ? (
            tops.map((t) => (
              <header key={t.name}>
                {t.name}
                <strong>{money(t.n)}</strong>
              </header>
            ))
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Requirement</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {enq.slice(0, 5).map(({ data: d }, i) => (
                  <tr key={i} onClick={() => edit(enq[i])}>
                    <td>
                      <i
                        style={{
                          color: colors[i % 4],
                          background: colors[i % 4] + "19",
                        }}
                      >
                        {d.Name.slice(0, 2).toUpperCase()}
                      </i>
                      {d.Name}
                    </td>
                    <td>{d.Subject}</td>
                    <td>
                      <span className={"badge " + d.Status}>{d.Status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!analytics && !enq.length && <p>No enquiries this month</p>}
        </section>
        <section className="panel">
          <header>
            <h2>GST summary</h2>
            <button
              aria-label="Open GST filings"
              onClick={() => go("GST filings")}
            >
              <ArrowUpRight />
            </button>
          </header>
          <p>Estimated GST payable</p>
          <strong className="big">
            {money(gstSummary(rows, period).payable)}
          </strong>
          <header>
            Output tax <em>{money(gstSummary(rows, period).output)}</em>
          </header>
          <header>
            Input credit <em>{money(gstSummary(rows, period).input)}</em>
          </header>
          <hr />
          <header>
            Enquiry conversion{" "}
            <em>{Math.round((parts[2].count * 100) / (enq.length || 1))}%</em>
          </header>
        </section>
      </div>
    </>
  );
}
