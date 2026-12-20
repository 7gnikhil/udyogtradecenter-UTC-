import {
  ArrowRight,
  ArrowSquareOut,
  Barcode as BarcodeIcon,
  Download,
  FloppyDisk,
  Plus,
  Printer,
  SectionIcon,
} from "./icons";
import { useState, useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { QRCodeSVG } from "qrcode.react";
import { Row, money, day, month, tax, total } from "../model";
import {
  Line,
  docs,
  readLines,
  validateDocs,
  lots,
  books,
  amount,
  xmlVouchers,
} from "../operations";

export const trade = "Billing & stock";
const sections = [
  "New document",
  "Register",
  "Warehouses",
  "Print setup",
  "Tally XML",
  "Backup & sync",
];
const label = (k: string) => (k === "Invoices" ? "POS invoice" : k);
const empty = (): Line => ({
  sku: "",
  qty: 1,
  price: 0,
  warehouse: "Main",
  batch: "",
  expiry: "",
  hsn: "",
});
const serial = () => crypto.randomUUID().slice(0, 8).toUpperCase();
const download = (filename: string, body: string) => {
  const a = document.createElement("a");
  a.download = filename;
  a.href = URL.createObjectURL(
    new Blob([body], {
      type: filename.endsWith(".xml") ? "application/xml" : "application/json",
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
const kinds = [
  ...docs,
  "Inventory",
  "Journal",
  "Manufacturing",
  "Stock movements",
  "Payments",
  "Print settings",
  "Government receipt",
];
function Barcode({ sku }: { sku: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (ref.current && /^[ -~]+$/.test(sku))
      JsBarcode(ref.current, sku, { format: "CODE128", width: 2, height: 50 });
  }, [sku]);
  return /^[ -~]+$/.test(sku) ? (
    <svg ref={ref} className="max-w-full" />
  ) : (
    <p>Barcode labels require an ASCII SKU.</p>
  );
}
function parseTally(xml: string) {
  if (xml.length > 2000000 || /<!DOCTYPE/i.test(xml))
    throw Error("Use plain XML under 2 MB.");
  const tree = new DOMParser().parseFromString(xml, "application/xml");
  const vs = Array.from(tree.getElementsByTagName("VOUCHER"));
  if (tree.querySelector("parsererror") || !vs.length)
    throw Error("No valid XML vouchers found.");
  return vs.flatMap((v, i) => {
    const date = v.querySelector("DATE")?.textContent?.trim() || "";
    const ref =
      v.querySelector("NARRATION")?.textContent ||
      v.querySelector("VOUCHERNUMBER")?.textContent ||
      "Voucher " + (i + 1);
    const entries = Array.from(v.getElementsByTagName("*"))
      .filter((e) =>
        ["ALLLEDGERENTRIES.LIST", "LEDGERENTRIES.LIST"].includes(e.tagName),
      )
      .map((e) => ({
        name: e.querySelector("LEDGERNAME")?.textContent?.trim(),
        value: Number(e.querySelector("AMOUNT")?.textContent),
      }));
    if (
      !/^\d{8}$/.test(date) ||
      entries.length < 2 ||
      entries.some((l) => !l.name || !Number.isFinite(l.value)) ||
      amount(entries.reduce((a, e) => a + e.value, 0)) !== 0
    )
      throw Error("Invalid or unbalanced voucher " + (i + 1));
    const pairs: Row["data"][] = [];
    for (const a of entries.filter((e) => e.value < 0))
      for (const b of entries.filter((e) => e.value > 0)) {
        const n = amount(Math.min(-a.value, b.value));
        if (n <= 0) continue;
        pairs.push({
          Debit: a.name,
          CreditAccount: b.name,
          Amount: String(n),
          Date: date.slice(0, 4) + "-" + date.slice(4, 6) + "-" + date.slice(6),
          Reference: ref,
        });
        a.value = amount(a.value + n);
        b.value = amount(b.value - n);
      }
    return pairs;
  });
}
export function Trade({
  rows,
  company,
  id,
  user,
  commit,
  initial,
  go,
}: {
  rows: Row[];
  company: string;
  id: string;
  user: string;
  commit: (next: Row[]) => Promise<void>;
  initial?: Row;
  go: (s: string) => void;
}) {
  const key = "utc-trade:" + id + ":" + user;
  const [tab, show] = useState(initial ? 1 : 0),
    [selected, pick] = useState(initial?.id || ""),
    [kind, type] = useState("Invoices"),
    [number, numbering] = useState(serial),
    [date, setDate] = useState(day()),
    [party, setParty] = useState(""),
    [reference, link] = useState(""),
    [gst, rate] = useState("18"),
    [supply, region] = useState("Local"),
    [destination, dest] = useState(""),
    [lines, set] = useState<Line[]>([empty()]),
    [message, tell] = useState(""),
    [busy, lock] = useState(false),
    [query, search] = useState(""),
    [scan, code] = useState(""),
    [period, choose] = useState(month()),
    [preview, review] = useState<Row[]>([]),
    [printSKU, barcode] = useState(""),
    [due, setDue] = useState(day()),
    [paid, paidBy] = useState(false);
  const [credit, allowCredit] = useState(false);
  const [queue, enqueue] = useState<Row[]>(() =>
    JSON.parse(localStorage.getItem(key + "queue") || "[]"),
  );
  const [enabled, enable] = useState(
    () => localStorage.getItem(key + "auto") === "yes",
  );
  const all = [
    ...queue.filter((x) => !rows.some((y) => y.id === x.id)),
    ...rows,
  ];
  const items = all.filter((r) => r.kind === "Inventory");
  const records = all.filter((r) => docs.includes(r.kind));
  const current = records.find((r) => r.id === selected);
  const settings = rows.find((r) => r.kind === "Print settings")?.data || {};
  const profile = rows.find((r) => r.kind === "Profile")?.data || {};
  const [style, template] = useState(settings.Style || "Classic"),
    [footer, terms] = useState(settings.Footer || ""),
    [upi, address] = useState(settings.UPI || ""),
    [colour, tint] = useState(settings.Colour || "#6848db");
  const stock = lots(all);
  const build = (kind: string, data: Row["data"]): Row => ({
    kind,
    data,
    company_id: id,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  });
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    lock(true);
    tell("");
    try {
      await fn();
    } catch (e) {
      tell((e as Error).message || "Could not save. Check your connection.");
    } finally {
      lock(false);
    }
  };
  const sync = () =>
    run(async () => {
      if (!queue.length) return;
      const missing = queue.filter((x) => !rows.some((r) => r.id === x.id));
      if (missing.length) {
        validateDocs(rows, missing);
        await commit(missing);
      }
      localStorage.removeItem(key + "queue");
      enqueue([]);
      tell("Offline documents synced.");
    });
  useEffect(() => {
    const online = () => {
      if (queue.length) sync();
    };
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  });
  const snapshot = () =>
    JSON.stringify({
      id,
      time: new Date().toISOString(),
      rows: rows.filter((r) => kinds.includes(r.kind) && r.company_id === id),
    });
  useEffect(() => {
    if (enabled && rows.length)
      try {
        const snap = snapshot();
        const last = localStorage.getItem(key + "latest");
        if (last && day(new Date(JSON.parse(last).time)) !== day())
          localStorage.setItem(key + "previous", last);
        localStorage.setItem(key + "latest", snap);
      } catch {
        tell("Local backup failed. Check device storage and export a file.");
      }
  }, [enabled, rows]);
  function restore(text: string) {
    const file = JSON.parse(text);
    if (
      file.id !== id ||
      !Array.isArray(file.rows) ||
      file.rows.some(
        (x: Row) =>
          x.company_id !== id ||
          !kinds.includes(x.kind) ||
          !x.id ||
          typeof x.created_at !== "string" ||
          !x.data ||
          Object.values(x.data).some((v) => typeof v !== "string"),
      )
    )
      throw Error("Select a valid backup for this workspace.");
    const missing = (file.rows as Row[])
      .filter((x) => !rows.some((y) => y.id === x.id))
      .map((x) => ({
        ...build(x.kind, x.data),
        id: x.id,
        created_at: x.created_at,
      }))
      .reverse();
    for (const r of missing) {
      if (
        r.kind === "Inventory" &&
        (!r.data.SKU || !r.data.Name || !(+r.data.Opening >= 0))
      )
        throw Error("Invalid inventory backup.");
      if (
        r.kind === "Print settings" &&
        r.data.UPI &&
        r.data.UPI !== settings.UPI
      )
        throw Error("Review the payment address in Print setup first.");
      if (
        docs.includes(r.kind) &&
        (!r.data.Number || !r.data.Date || !(+r.data.Amount >= 0))
      )
        throw Error("Invalid document in backup.");
    }
    if (!missing.length) throw Error("All records already exist.");
    review(missing);
  }
  const update = (i: number, v: Partial<Line>) =>
    set(lines.map((l, j) => (i === j ? { ...l, ...v } : l)));
  const product = (sku: string) => items.find((r) => r.data.SKU === sku)?.data;
  const taxable = amount(lines.reduce((n, l) => n + l.qty * l.price, 0));
  const grand = amount(taxable + amount((taxable * +gst) / 100));
  const adjustment = [
    "Credit note",
    "Debit note",
    "Sales return",
    "Purchase return",
  ].includes(kind);
  function load(r: Row, k: string) {
    const d = r.data;
    type(k);
    link(d.Number);
    numbering(serial());
    setDate(day());
    setDue(day());
    rate(d.GST);
    region(d.Supply);
    setParty(d.Customer);
    set(readLines(d).length ? readLines(d) : [empty()]);
    paidBy(false);
    show(0);
    tell("");
  }
  function scanItem(value = scan) {
    const item = product(value.trim());
    if (!item) return tell("SKU not found in Inventory.");
    const l = { ...empty(), sku: item.SKU, price: +item.Cost };
    set([...lines.filter((x) => x.sku), l]);
    code("");
    tell("");
  }
  async function submit() {
    const data = {
      Number: number.trim(),
      Customer: party.trim() || "Walk-in",
      Date: date,
      Due: due,
      Amount: taxable.toFixed(2),
      GST: gst,
      Supply: supply,
      Destination: destination.trim(),
      Credit:
        kind === "Purchase bill"
          ? credit
            ? "Yes"
            : "No"
          : ["Purchase return", "Debit note"].includes(kind)
            ? records.find(
                (r) =>
                  r.kind === "Purchase bill" && r.data.Number === reference,
              )?.data.Credit || "No"
            : "No",
      Reference: reference,
      Lines: JSON.stringify(lines),
      HSN: lines.map((l) => l.hsn).join(", "),
      Description: lines.map((l) => l.sku + " × " + l.qty).join(", "),
    };
    const r = build(kind, data);
    const next = [r];
    if (kind === "Invoices" && paid)
      next.push(
        build("Payments", {
          Date: date,
          Reference: "POS " + data.Number,
          Invoice: data.Number,
          Amount: String(grand),
        }),
      );
    validateDocs(all, next);
    if (!navigator.onLine) {
      if (!enabled)
        throw Error("Enable offline storage on this trusted device first.");
      const pending = [...queue, ...next];
      localStorage.setItem(key + "queue", JSON.stringify(pending));
      enqueue(pending);
    } else {
      if (queue.length) throw Error("Sync pending documents first.");
      await commit(next);
    }
    pick(r.id);
    show(1);
    tell(
      navigator.onLine ? "Saved" : "Queued on this device. Reconnect to sync.",
    );
    allowCredit(false);
    set([empty()]);
    setParty("");
    link("");
    numbering(serial());
    paidBy(false);
  }
  const d = current?.data;
  const balance = d
    ? amount(
        total(d) -
          all.reduce(
            (s, r) =>
              s +
              (r.kind === "Payments" && r.data.Invoice === d.Number
                ? +r.data.Amount
                : ["Sales return", "Credit note"].includes(r.kind) &&
                    r.data.Reference === d.Number
                  ? total(r.data)
                  : 0),
            0,
          ),
      )
    : 0;
  const upiURL =
    "upi://pay?" +
    new URLSearchParams({
      pa: settings.UPI,
      pn: company,
      am: balance.toFixed(2),
      cu: "INR",
      tn: d?.Number || "",
    })
      .toString()
      .replaceAll("+", "%20");
  return (
    <div className="trade">
      <div className="tabs">
        {sections.map((t, i) => (
          <button
            key={t}
            className={tab === i ? "active" : ""}
            onClick={() => {
              show(i);
              tell("");
              review([]);
            }}
          >
            <SectionIcon name={t} />
            {t}
          </button>
        ))}
      </div>
      {queue.length > 0 && (
        <button className="link" disabled={busy} onClick={sync}>
          Sync {queue.length} pending records
        </button>
      )}
      {message && (
        <p role="status" className="trade-message">
          {message}
        </p>
      )}
      {tab === 0 && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            run(submit);
          }}
        >
          <header>
            <h2>{label(kind)}</h2>
            <button
              type="button"
              className="link"
              onClick={() => go("Inventory")}
            >
              Manage inventory <ArrowRight />
            </button>
          </header>
          <div className="pair">
            <label>
              Document
              <select
                value={kind}
                onChange={(e) => {
                  type(e.target.value);
                  link("");
                  paidBy(false);
                }}
              >
                {docs.map((k) => (
                  <option key={k} value={k}>
                    {label(k)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Number
              <input
                required
                value={number}
                onChange={(e) => numbering(e.target.value)}
              />
            </label>
            <label>
              Date
              <input
                required
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            {kind === "Invoices" && (
              <label>
                Due date
                <input
                  type="date"
                  min={date}
                  required
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </label>
            )}
            {kind === "Transfer" ? (
              <label>
                Destination
                <input
                  required
                  value={destination}
                  onChange={(e) => dest(e.target.value)}
                />
              </label>
            ) : (
              <label>
                Customer or supplier
                <input
                  list="parties"
                  placeholder="Walk-in"
                  required={kind !== "Invoices"}
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                />
                <datalist id="parties">
                  {rows
                    .filter((r) => r.kind === "Customers")
                    .map((r) => (
                      <option key={r.id}>{r.data.Name}</option>
                    ))}
                </datalist>
              </label>
            )}
            {adjustment ? (
              <label>
                Original document
                <select
                  required
                  value={reference}
                  onChange={(e) => {
                    const r = records.find(
                      (x) =>
                        x.data.Number === e.target.value &&
                        x.kind ===
                          (["Sales return", "Credit note"].includes(kind)
                            ? "Invoices"
                            : "Purchase bill"),
                    );
                    if (r) load(r, kind);
                  }}
                >
                  <option value="">Choose original</option>
                  {records
                    .filter(
                      (r) =>
                        r.kind ===
                        (["Sales return", "Credit note"].includes(kind)
                          ? "Invoices"
                          : "Purchase bill"),
                    )
                    .map((r) => (
                      <option key={r.id} value={r.data.Number}>
                        {r.data.Number} · {r.data.Customer}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <label>
                Order reference
                <input
                  value={reference}
                  onChange={(e) => link(e.target.value)}
                />
              </label>
            )}
          </div>
          <p>
            Scan with a keyboard barcode reader or type a SKU. Review the unit
            price before saving.
          </p>
          <header>
            <input
              aria-label="Scan SKU"
              placeholder="Scan SKU"
              value={scan}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  scanItem();
                }
              }}
              onChange={(e) => code(e.target.value)}
            />
            <button type="button" className="link" onClick={() => scanItem()}>
              Add SKU
            </button>
          </header>
          {"BarcodeDetector" in window && (
            <details>
              <summary>Scan barcode with camera</summary>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file)
                    run(async () => {
                      const detector = new (window as any).BarcodeDetector();
                      const image = await createImageBitmap(file);
                      try {
                        const [hit] = await detector.detect(image);
                        if (!hit)
                          throw Error(
                            "No barcode detected. Try a clearer photo.",
                          );
                        scanItem(hit.rawValue);
                      } finally {
                        image.close();
                      }
                    });
                }}
              />
            </details>
          )}
          {lines.map((l, i) => (
            <fieldset key={i} className="trade-line">
              <header>
                <b>Item {i + 1}</b>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => set(lines.filter((_, j) => i !== j))}
                  >
                    Remove
                  </button>
                )}
              </header>
              <div className="pair">
                <label>
                  SKU
                  <select
                    required
                    value={l.sku}
                    onChange={(e) =>
                      update(i, {
                        sku: e.target.value,
                        price: +product(e.target.value)?.Cost || 0,
                      })
                    }
                  >
                    <option value="">Choose item</option>
                    {items.map(({ id, data: x }) => (
                      <option value={x.SKU} key={id}>
                        {x.SKU} · {x.Name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  HSN
                  <input
                    value={l.hsn}
                    onChange={(e) => update(i, { hsn: e.target.value })}
                  />
                </label>
                <label>
                  Quantity
                  <input
                    type="number"
                    required
                    step=".01"
                    min=".01"
                    value={l.qty}
                    onChange={(e) => update(i, { qty: +e.target.value })}
                  />
                </label>
                <label>
                  Unit price (₹)
                  <input
                    type="number"
                    required
                    step=".01"
                    min="0"
                    value={l.price}
                    onChange={(e) => update(i, { price: +e.target.value })}
                  />
                </label>
                <label>
                  Warehouse
                  <input
                    required
                    list="places"
                    value={l.warehouse}
                    onChange={(e) => update(i, { warehouse: e.target.value })}
                  />
                </label>
                <label>
                  Batch
                  <input
                    value={l.batch}
                    onChange={(e) => update(i, { batch: e.target.value })}
                  />
                </label>
                <label>
                  Expiry
                  <input
                    type="date"
                    value={l.expiry}
                    onChange={(e) => update(i, { expiry: e.target.value })}
                  />
                </label>
                <label>
                  Use available lot
                  <select
                    value=""
                    onChange={(e) => {
                      const x = stock[Number(e.target.value)];
                      if (x)
                        update(i, {
                          warehouse: x.warehouse,
                          batch: x.batch,
                          expiry: x.expiry,
                        });
                    }}
                  >
                    <option value="">Select lot</option>
                    {stock.map(
                      (x, j) =>
                        x.sku === l.sku &&
                        x.qty > 0 && (
                          <option value={j} key={j}>
                            {x.warehouse} · {x.batch} · {x.expiry} · {x.qty}{" "}
                            available
                          </option>
                        ),
                    )}
                  </select>
                </label>
              </div>
            </fieldset>
          ))}
          <datalist id="places">
            {[...new Set(stock.map((x) => x.warehouse))].map((w) => (
              <option key={w}>{w}</option>
            ))}
          </datalist>
          <button
            type="button"
            className="link"
            onClick={() => set([...lines, empty()])}
          >
            <Plus /> Add item
          </button>
          <div className="pair">
            <label>
              GST rate (%)
              <input
                type="number"
                required
                min="0"
                max="100"
                step=".01"
                value={gst}
                onChange={(e) => rate(e.target.value)}
              />
            </label>
            <label>
              Supply
              <select value={supply} onChange={(e) => region(e.target.value)}>
                <option>Local</option>
                <option>Interstate</option>
              </select>
            </label>
          </div>
          {kind === "Purchase bill" && (
            <label>
              <input
                type="checkbox"
                checked={credit}
                onChange={(e) => allowCredit(e.target.checked)}
              />{" "}
              Eligible input tax credit
            </label>
          )}
          {kind === "Invoices" && (
            <label>
              <input
                type="checkbox"
                checked={paid}
                onChange={(e) => paidBy(e.target.checked)}
              />{" "}
              Payment received in full · bank or UPI
            </label>
          )}
          <p>
            {kind === "Transfer"
              ? "Moves stock only."
              : adjustment
                ? "Returns reverse value and stock. Notes adjust value only."
                : "Only invoices and purchase bills post stock and accounting entries."}
          </p>
          <footer>
            <b>{money(grand)}</b>
            <button className="primary" disabled={busy}>
              Save document
            </button>
          </footer>
        </form>
      )}
      {tab === 1 && (
        <>
          <section className="panel">
            <input
              placeholder="Find number, party or item"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <div className="trade-list">
              {records
                .filter((r) =>
                  [
                    label(r.kind),
                    r.data.Number,
                    r.data.Customer,
                    r.data.Description,
                  ]
                    .join(" ")
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((r) => (
                  <button
                    key={r.id}
                    className={selected === r.id ? "active" : ""}
                    onClick={() => pick(r.id)}
                  >
                    <span>
                      {label(r.kind)} · {r.data.Number}
                      <small>
                        {r.data.Customer} · {r.data.Date}
                      </small>
                    </span>
                    <b>{money(total(r.data))}</b>
                  </button>
                ))}
              {!records.length && <p>No documents yet.</p>}
            </div>
          </section>
          {current && d && (
            <section className="panel">
              <article
                className={"trade-print " + settings.Style}
                style={{
                  borderTop: "5px solid " + (settings.Colour || "#694beb"),
                }}
              >
                <h2>{company}</h2>
                <p>
                  {profile.Address} {profile.GSTIN}
                </p>
                <header>
                  <b>
                    {current.kind === "Invoices" ? "Invoice" : current.kind}
                  </b>
                  <b>{d.Number}</b>
                </header>
                <p>
                  {d.Date} · {d.Customer}
                  {d.Reference && " · Ref " + d.Reference}
                  {d.Destination && " → " + d.Destination}
                </p>
                {readLines(d).length ? (
                  readLines(d).map((x, i) => (
                    <header key={i}>
                      <div>
                        <b>
                          {x.sku} · {product(x.sku)?.Name}
                        </b>
                        <p>
                          {x.qty} × {money(x.price)} · {x.warehouse} {x.batch}{" "}
                          {x.expiry} {x.hsn && "HSN " + x.hsn}
                        </p>
                      </div>
                      <b>{money(x.qty * x.price)}</b>
                    </header>
                  ))
                ) : (
                  <p>
                    {d.Description} · {d.HSN}
                  </p>
                )}
                <header>
                  Taxable value<b>{money(+d.Amount)}</b>
                </header>
                {d.Supply === "Local" ? (
                  <>
                    <header>
                      CGST<b>{money(amount(tax(d) / 2))}</b>
                    </header>
                    <header>
                      SGST<b>{money(tax(d) - amount(tax(d) / 2))}</b>
                    </header>
                  </>
                ) : (
                  <header>
                    IGST<b>{money(tax(d))}</b>
                  </header>
                )}
                <header>
                  <strong>Total</strong>
                  <strong>{money(total(d))}</strong>
                </header>
                {current.kind === "Invoices" && (
                  <>
                    <p>
                      Balance · {money(balance)} · Due {d.Due}
                    </p>
                    {settings.UPI && balance > 0 && (
                      <>
                        <QRCodeSVG size={150} marginSize={4} value={upiURL} />
                        <a href={upiURL}>
                          Pay {money(balance)} · {settings.UPI}
                        </a>
                        <p>Verify receipt before recording payment.</p>
                      </>
                    )}
                  </>
                )}
                <p>{settings.Footer}</p>
              </article>
              <div className="tabs">
                <button className="primary" onClick={() => window.print()}>
                  <Printer /> Print / PDF
                </button>
                {(
                  {
                    "Purchase order": ["Purchase bill"],
                    "Sales order": ["Delivery challan", "Invoices"],
                    "Delivery challan": ["Invoices"],
                    Invoices: ["Sales return", "Credit note"],
                    "Purchase bill": ["Purchase return", "Debit note"],
                  }[current.kind] || []
                ).map((k) => (
                  <button key={k} onClick={() => load(current, k)}>
                    Create {label(k)}
                  </button>
                ))}
              </div>
              {["Delivery challan", "Invoices"].includes(current.kind) && (
                <details>
                  <summary>Government documents</summary>
                  <p>
                    Check applicability and complete submission on the official
                    portal. The working file below is for review only. It is not
                    an IRN or an e-way bill.
                  </p>
                  <a
                    className="link"
                    href="https://einvoice1.gst.gov.in/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    E-invoice portal <ArrowSquareOut />
                  </a>
                  <a
                    className="link"
                    href="https://ewaybillgst.gov.in/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    E-way bill portal <ArrowSquareOut />
                  </a>
                  <button
                    onClick={() =>
                      download(
                        "review.json",
                        JSON.stringify(
                          {
                            supplier: company,
                            GSTIN: profile.GSTIN,
                            document: d,
                            items: readLines(d),
                          },
                          null,
                          2,
                        ),
                      )
                    }
                  >
                    <Download /> Download review data
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      run(async () => {
                        if (!f.get("irn") && !f.get("ewb"))
                          throw Error("Enter an IRN or e-way bill number.");
                        await commit([
                          build("Government receipt", {
                            Source: current.id,
                            IRN: String(f.get("irn")),
                            EWB: String(f.get("ewb")),
                          }),
                        ]);
                        tell("Reference saved for manual verification.");
                      });
                    }}
                  >
                    <label>
                      IRN
                      <input name="irn" pattern="[a-fA-F0-9]{64}" />
                    </label>
                    <label>
                      E-way bill number
                      <input name="ewb" pattern="[0-9]{12}" />
                    </label>
                    <button disabled={busy}>Record reference</button>
                    {rows
                      .filter(
                        (r) =>
                          r.kind === "Government receipt" &&
                          r.data.Source === current.id,
                      )
                      .map((r) => (
                        <p key={r.id}>
                          {r.data.IRN} {r.data.EWB} · Unverified
                        </p>
                      ))}
                  </form>
                </details>
              )}
            </section>
          )}
        </>
      )}
      {tab === 2 && (
        <section className="panel">
          <header>
            <h2>Warehouse balances</h2>
            <button
              className="link"
              onClick={() => {
                type("Transfer");
                show(0);
              }}
            >
              Transfer stock
            </button>
          </header>
          <p>
            Opening stock, manual movements and production use Main. Add other
            warehouses by receiving or transferring stock.
          </p>
          {stock.map((l, i) => (
            <header className="trade-row" key={i}>
              <div>
                <b>
                  {l.sku} · {l.warehouse}
                </b>
                <p>
                  {l.qty} {product(l.sku)?.Unit} · {l.batch || "No batch"}{" "}
                  {l.expiry &&
                    (l.expiry < day() ? "Expired " : "Expires ") + l.expiry}
                </p>
              </div>
              <button onClick={() => barcode(l.sku)}>Label</button>
            </header>
          ))}
          {printSKU && (
            <>
              <article className="trade-print">
                <h2>{product(printSKU)?.Name}</h2>
                <Barcode sku={printSKU} />
              </article>
              <button className="primary" onClick={() => window.print()}>
                <BarcodeIcon /> Print barcode
              </button>
            </>
          )}
        </section>
      )}
      {tab === 3 && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await commit([
                build("Print settings", {
                  Style: style,
                  Footer: footer,
                  UPI: upi,
                  Colour: colour,
                }),
              ]);
              tell("Print settings saved.");
            });
          }}
        >
          <h2>Invoice design</h2>
          <label>
            Template
            <select value={style} onChange={(e) => template(e.target.value)}>
              <option>Classic</option>
              <option>Receipt</option>
              <option>Compact</option>
            </select>
          </label>
          <label>
            Accent
            <input
              type="color"
              value={colour}
              onChange={(e) => tint(e.target.value)}
            />
          </label>
          <label>
            Terms and footer
            <textarea value={footer} onChange={(e) => terms(e.target.value)} />
          </label>
          <label>
            UPI ID
            <input
              value={upi}
              pattern="[a-zA-Z0-9._\-]+@[a-zA-Z0-9.\-]+"
              placeholder="business@bank"
              onChange={(e) => address(e.target.value)}
            />
          </label>
          <p>
            Check the payment address before sharing invoices. This setting
            applies to all outstanding invoices printed here.
          </p>
          <button className="primary mt-4" disabled={busy}>
            <FloppyDisk /> Save print settings
          </button>
        </form>
      )}
      {tab === 4 && (
        <section className="panel">
          <h2>Tally journal exchange</h2>
          <p>
            Use matching Tally ledger names. Test a copy first. Importing
            creates journals, not inventory documents. Avoid importing vouchers
            already posted here.
          </p>
          <label>
            Month
            <input
              type="month"
              value={period}
              onChange={(e) => choose(e.target.value)}
            />
          </label>
          <button
            className="primary my-4"
            disabled={!period}
            onClick={() =>
              download(
                "journal-" + period + ".xml",
                xmlVouchers(
                  books(rows, period).lines.filter((l) =>
                    l.Date.startsWith(period),
                  ),
                ),
              )
            }
          >
            Export vouchers
          </button>
          <label>
            Import Tally XML
            <input
              type="file"
              accept=".xml"
              onChange={(e) => {
                const f = e.target.files?.[0];
                review([]);
                if (f)
                  run(async () => {
                    const data = parseTally(await f.text());
                    if (!data.length) throw Error("No entries to import.");
                    review(data.map((d) => build("Journal", d)));
                  });
              }}
            />
          </label>
        </section>
      )}
      {tab === 5 && (
        <section className="panel">
          <h2>Backup & sync</h2>
          <p>
            On a trusted device, keep two local snapshots of billing, inventory,
            payments and journal records. Local files are unencrypted. Sign out
            does not erase them. This excludes staff, attachments and other
            workspace data.
          </p>
          <label>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => {
                const v = e.target.checked;
                enable(v);
                localStorage.setItem(key + "auto", v ? "yes" : "no");
                if (!v) {
                  localStorage.removeItem(key + "latest");
                  localStorage.removeItem(key + "previous");
                }
              }}
            />{" "}
            Enable automatic snapshots and offline billing
          </label>
          <p>
            Keep Billing & stock open during outages. Queued documents sync when
            the connection returns on this screen. Check pending records before
            switching devices.
          </p>
          <button
            className="primary my-4"
            onClick={() => download("utc-" + day() + ".json", snapshot())}
          >
            <Download /> Download backup
          </button>
          {["latest", "previous"].map((k) => (
            <button
              className="link"
              key={k}
              onClick={() =>
                run(async () => {
                  review([]);
                  const data = localStorage.getItem(key + k);
                  if (!data) throw Error("No snapshot available.");
                  restore(data);
                })
              }
            >
              Review {k} snapshot
            </button>
          ))}
          <label>
            Restore missing records
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                review([]);
                const f = e.target.files?.[0];
                if (f) run(async () => restore(await f.text()));
              }}
            />
          </label>
          <p>
            Use your own backup from this workspace. Existing record IDs are
            skipped.
          </p>
        </section>
      )}
      {!!preview.length && (
        <section className="panel">
          <h2>Review {preview.length} records</h2>
          <div className="trade-list">
            {preview.map((r) => (
              <p key={r.id}>
                {r.kind} · {Object.values(r.data).join(" · ")}
              </p>
            ))}
          </div>
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                if (
                  preview.some(
                    (r) =>
                      r.kind === "Journal" &&
                      rows.some(
                        (x) =>
                          x.kind === "Journal" &&
                          x.data.Reference === r.data.Reference &&
                          x.data.Date === r.data.Date &&
                          x.data.Debit === r.data.Debit &&
                          x.data.CreditAccount === r.data.CreditAccount &&
                          +x.data.Amount === +r.data.Amount,
                      ),
                  )
                )
                  throw Error("Duplicate journal detected. Check this file.");
                await commit(preview);
                tell("Records imported.");
                review([]);
              })
            }
          >
            Confirm import
          </button>
        </section>
      )}
    </div>
  );
}
