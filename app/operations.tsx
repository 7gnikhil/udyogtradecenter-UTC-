import {
  SectionIcon,
  ArrowRight,
  ArrowSquareOut,
  Download,
  WhatsappLogo,
} from "./icons";
import { useState } from "react";
import { Row, day, month, money, tax, total } from "../model";
import { amount, books, inventory, matchCSV, forecast } from "../operations";
import { questions } from "../industries";
import { intake } from "./intake";

export const tools = [
  "Ledger",
  "Bank matching",
  "Business advisor",
  "Reminders",
  "Data export",
];
export const modules = [
  "Inventory",
  "Stock movements",
  "Manufacturing",
  "Journal",
  ...tools,
];
type TableRow = Record<string, string | number>;
function Grid({ data, title }: { data: TableRow[]; title: string }) {
  const cols = Object.keys(data[0] || {});
  return (
    <section className="panel">
      <header>
        <h2>{title}</h2>
        {!!data.length && (
          <button
            className="link"
            onClick={() => {
              const blob = new Blob(
                [
                  "\ufeff" +
                    [cols, ...data.map((r) => cols.map((k) => r[k]))]
                      .map((r) =>
                        r
                          .map(
                            (x) =>
                              '"' +
                              (typeof x === "string"
                                ? x
                                    .replace(/^\s*[=+@-]/, "'$&")
                                    .replaceAll('"', '""')
                                : x) +
                              '"',
                          )
                          .join(","),
                      )
                      .join("\n"),
                ],
                { type: "text/csv" },
              );
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = title + ".csv";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 3000);
            }}
          >
            <Download /> Export CSV
          </button>
        )}
      </header>
      {!data.length ? (
        <p>No entries yet</p>
      ) : (
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                {cols.map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((r, i) => (
                <tr key={i}>
                  {cols.map((k) => (
                    <td key={k}>{r[k]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
function Compare({
  rows,
  period,
  gst,
}: {
  rows: Row[];
  period: string;
  gst: boolean;
}) {
  const [text, set] = useState("");
  const expected = rows
    .filter(
      (r) =>
        r.data.Date?.startsWith(period) &&
        (gst
          ? r.kind === "Expenses" && r.data.Credit === "Yes"
          : ["Payments", "Expenses"].includes(r.kind)),
    )
    .map(({ data: d, kind }) => ({
      date: d.Date,
      ref: gst ? d.Bill || d.Vendor : d.Reference || d.Invoice || d.Vendor,
      value: gst ? tax(d) : kind === "Expenses" ? -total(d) : +d.Amount,
    }));
  let result: ReturnType<typeof matchCSV> = [],
    error = "";
  try {
    if (text) result = matchCSV(text, expected);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <section className="panel">
      <h2>
        {gst ? "GSTR-2B credit review" : "Compare a bank statement"} · {period}
      </h2>
      <p>
        {gst
          ? "Use a three-column extract with invoice date, supplier bill number and GST amount. Compare with expenses marked for input credit. Review GSTIN and eligibility separately."
          : "Use a three-column CSV for this month. Payments are positive and expenses negative. Include the payment reference or vendor name."}{" "}
        Files stay in this browser tab.
      </p>
      <pre className="my-3 rounded-lg bg-slate-50 p-3 text-xs">
        date,reference,amount{"\n"}
        {period}-01,INV-01,180.00
      </pre>
      <input
        aria-label="Load CSV"
        type="file"
        accept=".csv"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) set(f.size > 1000000 ? "oversize" : await f.text());
        }}
      />
      {error && (
        <p role="alert">
          {text === "oversize" ? "Choose a file below 1 MB." : error}
        </p>
      )}
      {!!result.length && (
        <>
          <p>
            Check all suggested matches before posting. This comparison does not
            update your books.
          </p>
          <Grid title="Reconciliation" data={result} />
        </>
      )}
    </section>
  );
}
export function Operations({
  page,
  rows,
  period,
  go,
  company,
  slug,
}: {
  page: string;
  rows: Row[];
  period: string;
  go: (k: string) => void;
  company: string;
  slug: string;
}) {
  const [account, select] = useState("");
  const [term, search] = useState("");
  const [industry, setIndustry] = useState("");
  const list = (k: string) => rows.filter((r) => r.kind === k);
  const stock = inventory(rows),
    low = stock.filter((i) => i.quantity <= i.Reorder);
  const { lines, trial, profit } = books(rows, period);
  const due = list("Invoices")
    .map(({ data: d }) => ({
      ...d,
      Number: d.Number,
      Due: d.Due,
      Customer: d.Customer,
      balance: amount(
        total(d) -
          rows
            .filter(
              (x) =>
                ["Sales return", "Credit note"].includes(x.kind) &&
                x.data.Reference === d.Number,
            )
            .reduce((n, x) => n + total(x.data), 0) -
          list("Payments").reduce(
            (sum, p) =>
              sum + (p.data.Invoice === d.Number ? +p.data.Amount : 0),
            0,
          ),
      ),
    }))
    .filter((d) => d.balance > 0);
  const check = list(intake)[0]?.data;
  const category = check?.Industry || list("Profile")[0]?.data.Category || "";
  const key = "utc-cards-" + slug;
  const [hide, setHide] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem(key) || "[]"),
  );
  const [suppliers, setSuppliers] = useState<
    {
      name: string;
      slug: string;
      city: string;
      category: string;
      products: string;
    }[]
  >([]);
  const [feedback, notify] = useState("");
  if (page === "GST filings" || page === "Bank matching")
    return <Compare rows={rows} period={period} gst={page === "GST filings"} />;
  if (page === "Data export")
    return (
      <section className="panel">
        <h2>Workspace records</h2>
        <p>
          Download {rows.length} loaded records for {company}, including
          employee and financial information. Keep the file private. Uploaded
          files, authentication records and audit events beyond the latest 200
          are excluded.
        </p>
        <button
          className="primary mt-4"
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob(
                [
                  JSON.stringify({
                    company,
                    slug,
                    rows,
                    exported: new Date().toISOString(),
                  }),
                ],
                { type: "application/json" },
              ),
            );
            a.download = slug + "-" + day() + ".json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 3000);
          }}
        >
          <Download /> Download private JSON
        </button>
      </section>
    );
  if (["Inventory", "Stock movements", "Manufacturing"].includes(page))
    return (
      <>
        <div className="tabs">
          {["Inventory", "Stock movements", "Manufacturing"].map((k) => (
            <button
              key={k}
              className={k === page ? "active" : ""}
              onClick={() => go(k)}
            >
              <SectionIcon name={k} />
              {k}
            </button>
          ))}
        </div>
        <section className="panel">
          <h2>
            {money(stock.reduce((n, i) => n + i.cost * i.quantity, 0))} in stock
          </h2>
          <p>
            {stock.length} items · {low.length} at or below reorder level ·
            Valued at entered unit cost
          </p>
          <p>
            Set opening balances in Inventory. Record receipts and issues in
            Stock movements. Completing a work order consumes the input and adds
            its output. Enter financial costs separately in the ledger.
          </p>
        </section>
        <Grid
          title="Stock on hand"
          data={stock.map((i) => ({
            SKU: i.SKU,
            Item: i.Name,
            Available: i.quantity,
            Unit: i.Unit,
            Value: money(i.quantity * i.cost),
            Status: i.quantity <= i.Reorder ? "Reorder" : "In stock",
          }))}
        />
      </>
    );
  if (page === "Journal" || page === "Ledger") {
    const filtered = lines.filter((l) => !account || account === l.Account);
    const balance = filtered.reduce((n, l) => n + l.Debit - l.Credit, 0);
    return (
      <>
        <div className="tabs">
          {["Ledger", "Journal", "Bank matching"].map((k) => (
            <button
              key={k}
              onClick={() => go(k)}
              className={page === k ? "active" : ""}
            >
              <SectionIcon name={k} />
              {k}
            </button>
          ))}
        </div>
        <section className="panel">
          <h2>
            {money(profit)} operating result · {period}
          </h2>
          <p>
            Invoices post to customer receivables. Payments and expenses assume
            bank settlement. Use Journal for cash transfers, payroll, stock
            costs and adjustments.
          </p>
        </section>
        {page === "Ledger" && (
          <>
            <section className="panel">
              <label>
                Account through {period}
                <select
                  value={account}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">All accounts</option>
                  {trial.map((t) => (
                    <option key={t.Account}>{t.Account}</option>
                  ))}
                </select>
              </label>
              <p>
                Closing balance · {money(Math.abs(balance))}{" "}
                {balance < 0 ? "Cr" : "Dr"}
              </p>
            </section>
            <Grid data={filtered} title="General ledger" />
            <Grid data={trial} title="Trial balance" />
            <Grid
              title="Balance sheet"
              data={["Asset", "Liability", "Equity"]
                .map((group) => ({
                  Group: group,
                  "Closing balance": money(
                    trial
                      .filter((t) => t.Account.startsWith(group))
                      .reduce(
                        (s, t) =>
                          s +
                          (t.Debit - t.Credit) * (group === "Asset" ? 1 : -1),
                        0,
                      ),
                  ),
                }))
                .concat({
                  Group: "Cumulative earnings",
                  "Closing balance": money(
                    trial
                      .filter((t) => /^(Income|Expense)/.test(t.Account))
                      .reduce((s, t) => s + t.Credit - t.Debit, 0),
                  ),
                })}
            />
            <Grid
              title="Income statement"
              data={trial
                .filter((t) => /^(Income|Expense)/.test(t.Account))
                .map((t) => ({
                  Account: t.Account,
                  Result: money(
                    lines
                      .filter(
                        (l) =>
                          l.Date.startsWith(period) && l.Account === t.Account,
                      )
                      .reduce((n, l) => n + l.Credit - l.Debit, 0),
                  ),
                }))}
            />
          </>
        )}
      </>
    );
  }
  if (page === "Reminders") {
    const alerts = [
      ...due.map((d) => ({
        phone:
          list("Customers").find((r) => r.data.Name === d.Customer)?.data
            .Phone || "",
        name: d.Customer,
        text:
          "Hello " +
          d.Customer +
          ", " +
          money(d.balance) +
          " is outstanding on invoice " +
          d.Number +
          " from " +
          company +
          ", due " +
          d.Due +
          ".",
      })),
      ...list("Enquiries")
        .filter((r) => r.data.Status === "New")
        .map(({ data: d }) => ({
          phone: d.Phone || "",
          name: d.Name,
          text:
            "Hello " +
            d.Name +
            ", we received your enquiry for " +
            d.Subject +
            " at " +
            company +
            ". Can we discuss your requirements?",
        })),
      ...list("GST filings")
        .filter((r) => r.data.Status !== "Filed")
        .map(({ data: d }) => ({
          phone: "",
          name: "GST reminder",
          text:
            company +
            " · " +
            d.Return +
            " for " +
            d.Period +
            " is due " +
            d.Due +
            ".",
        })),
    ];
    return (
      <section className="panel">
        <h2>{alerts.length} follow-ups</h2>
        <p>
          Review each draft and confirm the recipient in WhatsApp. Only contact
          people who agreed to receive messages.
        </p>
        {alerts.map((a, i) => {
          const n = a.phone.replace(/\D/g, "");
          return (
            <div key={i} className="border-t border-slate-100 py-4 mt-3">
              <b>{a.name}</b>
              <p>{a.text}</p>
              <a
                className="link mt-2"
                rel="noreferrer"
                target="_blank"
                href={
                  "https://wa.me/" +
                  (n.length === 10 ? "91" : "") +
                  n +
                  "?text=" +
                  encodeURIComponent(a.text)
                }
              >
                <WhatsappLogo /> Open WhatsApp draft <ArrowSquareOut />
              </a>
            </div>
          );
        })}
      </section>
    );
  }
  const m = month(-1, month());
  const history: number[] = [];
  for (let i = 0; i < 12; i++) {
    const t = month(-i, m),
      v = list(intake).find((r) => r.data.Period === t)?.data["Monthly sales"];
    const inv = list("Invoices").filter((r) => r.data.Date.startsWith(t));
    if (!inv.length && !v) break;
    history.unshift(
      inv.length
        ? inv.reduce((a, r) => a + Number(r.data.Amount), 0)
        : Number(v),
    );
  }
  const model = forecast(history);
  const cards = [
    ["Outstanding", money(due.reduce((n, d) => n + d.balance, 0)), "Reminders"],
    ["Low stock", String(low.length), "Inventory"],
    [
      "Open orders",
      String(
        list("Manufacturing").filter((r) => r.data.Stage !== "Completed")
          .length,
      ),
      "Manufacturing",
    ],
    [
      "New leads",
      String(list("Enquiries").filter((r) => r.data.Status === "New").length),
      "Enquiries",
    ],
  ];
  const prompts = questions(industry || category, check?.Goal || "").filter(
    (q) => !check?.[q],
  );
  const catalog = list("Portfolio");
  const missing = catalog.filter(
    (r) => !r.data.Image || !r.data.Details || !r.data.Sector,
  );
  return (
    <>
      <section className="panel">
        <h2>{category || company} · Business review</h2>
        <details className="my-3">
          <summary>Choose dashboard cards on this device</summary>
          {cards.map(([label]) => (
            <label key={label} className="flex items-center gap-2 py-2">
              <input
                type="checkbox"
                style={{ width: 18 }}
                checked={!hide.includes(label)}
                onChange={() => {
                  const next = hide.includes(label)
                    ? hide.filter((k) => k !== label)
                    : [...hide, label];
                  setHide(next);
                  localStorage.setItem(key, JSON.stringify(next));
                }}
              />
              {label}
            </label>
          ))}
        </details>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards
            .filter(([k]) => !hide.includes(k))
            .map(([label, value, target]) => (
              <button
                key={label}
                className="rounded-xl bg-violet-50 p-4 text-left flex-col !items-start"
                onClick={() => go(target)}
              >
                {label}
                <strong className="text-lg">{value}</strong>
              </button>
            ))}
        </div>
      </section>
      <section className="panel">
        <h2>Sales forecast · {month()}</h2>
        {model ? (
          <>
            <h2>{money(model.prediction)}</h2>
            <p>
              Linear regression on {history.length} consecutive closed months.
              Average trend {money(model.slope)} per month. Uses pre-tax
              invoices or monthly check-ins where invoices are missing.
              Estimates may miss seasonality.
            </p>
          </>
        ) : (
          <p>
            Add sales figures for at least three consecutive months ending {m}{" "}
            to fit a trend.
          </p>
        )}
        <p>
          {low.length
            ? "Review purchases for " + low.map((i) => i.Name).join(", ")
            : "No low stock alerts."}
        </p>
        <p>
          {missing.length
            ? "Complete photos, sectors or details for " +
              missing.map((r) => r.data.Title).join(", ")
            : catalog.length
              ? "Your products have photos, sectors and descriptions."
              : "Publish your first product to start receiving product enquiries."}
        </p>
        <button className="link" onClick={() => go("Portfolio")}>
          Review portfolio <ArrowRight />
        </button>
      </section>
      <section className="panel">
        <h2>Industry questions</h2>
        <input
          className="mt-3"
          aria-label="Industry"
          value={industry}
          placeholder={category || "Enter your industry"}
          onChange={(e) => setIndustry(e.target.value)}
        />
        {prompts.slice(0, 3).map((q) => (
          <p key={q}>{q}</p>
        ))}
        <button className="link mt-3" onClick={() => go(intake)}>
          Update business check-in <ArrowRight />
        </button>
      </section>
      <section className="panel">
        <h2>Supplier recommendations</h2>
        <p>
          Matches approved public listings to your search or low-stock item
          names.
        </p>
        <input
          className="my-3"
          placeholder="Material, product or service"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        <button
          className="primary"
          onClick={async () => {
            const words = (term.trim() || low.map((i) => i.Name).join(" "))
              .toLowerCase()
              .split(/\s+/)
              .filter(Boolean);
            if (!words.length) return notify("Enter a product or service.");
            try {
              const res = await fetch("/api/suppliers");
              if (!res.ok) throw Error();
              const data: typeof suppliers = await res.json();
              const scored = data
                .filter((s) => s.slug !== slug)
                .map((s) => ({
                  ...s,
                  score: words.filter((w) =>
                    [s.name, s.products, s.category]
                      .join(" ")
                      .toLowerCase()
                      .includes(w),
                  ).length,
                }))
                .filter((s) => s.score)
                .sort((a, b) => b.score - a.score);
              setSuppliers(scored.slice(0, 10));
              notify(scored.length ? "" : "No matching approved listings yet.");
            } catch {
              notify("Directory unavailable. Please try again.");
            }
          }}
        >
          Find suppliers
        </button>
        <p>{feedback}</p>
        {suppliers.map((s) => (
          <a
            key={s.slug}
            className="link mt-3"
            href={"/?site=" + encodeURIComponent(s.slug)}
            target="_blank"
            rel="noreferrer"
          >
            {s.name} · {s.category} · {s.city} <ArrowSquareOut />
          </a>
        ))}
      </section>
    </>
  );
}
