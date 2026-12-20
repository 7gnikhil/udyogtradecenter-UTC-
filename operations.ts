import type { Row } from "./model";
type Data = Row["data"];
export const accounts = [
  "Asset · Bank",
  "Asset · Cash",
  "Asset · Stock",
  "Asset · GST input",
  "Asset · Equipment",
  "Liability · GST output",
  "Liability · Suppliers",
  "Liability · Loans",
  "Equity · Capital",
  "Income · Sales",
  "Income · Other",
  "Expense · Operations",
  "Expense · Payroll",
  "Expense · Materials",
];
export const amount = (x: number) => Math.round(x * 100) / 100;
export function inventory(rows: Row[]) {
  const items = rows
    .filter((r) => r.kind === "Inventory")
    .map(({ data: d }) => ({
      ...d,
      SKU: d.SKU,
      Name: d.Name,
      Unit: d.Unit,
      Reorder: +d.Reorder,
      quantity: +d.Opening,
      cost: +d.Cost,
    }));
  const bySku = new Map(items.map((i) => [i.SKU, i]));
  const move = (sku: string, n: number) => {
    const item = bySku.get(sku);
    if (!item) throw Error("Select an existing inventory SKU.");
    item.quantity = amount(item.quantity + n);
  };
  for (const { kind, data: d } of rows) {
    if (kind === "Stock movements")
      move(d.SKU, (d.Direction === "In" ? 1 : -1) * Number(d.Quantity));
    if (kind === "Manufacturing" && d.Stage === "Completed") {
      move(d.Material, -Number(d.Consumed));
      move(d.Product, Number(d.Produced));
    }
  }
  return items;
}
export function validateOperation(rows: Row[], current: Row, remove: boolean) {
  const { data: d, kind } = current;
  const rest = rows.filter((r) => r.id !== current.id);
  if (!remove) {
    if (
      ["SKU", "Order", "Debit", "CreditAccount"].some(
        (k) => k in d && !d[k].trim(),
      )
    )
      throw Error("Fill in all required fields.");
    if (kind === "Journal" && (d.Debit === d.CreditAccount || !(+d.Amount > 0)))
      throw Error("Choose different accounts and a positive amount.");
    if (
      kind === "Inventory" &&
      rest.some(
        (r) =>
          r.kind === kind && r.data.SKU.toLowerCase() === d.SKU.toLowerCase(),
      )
    )
      throw Error("This SKU already exists.");
    if (kind === "Stock movements" && !(+d.Quantity > 0))
      throw Error("Enter a positive quantity.");
    if (kind === "Manufacturing") {
      if (rest.some((r) => r.kind === kind && r.data.Order === d.Order))
        throw Error("Work order already exists.");
      if (d.Material === d.Product || !(+d.Consumed > 0 && +d.Produced > 0))
        throw Error(
          "Use distinct input and output SKUs and positive quantities.",
        );
    }
    rest.push(current);
  }
  if (["Inventory", "Stock movements", "Manufacturing"].includes(kind)) {
    const items = inventory(rest);
    const keys = new Set(items.map((i) => i.SKU));
    if (
      rest.some(
        (r) =>
          r.kind === "Manufacturing" &&
          (!keys.has(r.data.Material) || !keys.has(r.data.Product)),
      )
    )
      throw Error("Work orders reference this SKU.");
    if (items.some((i) => i.quantity < 0))
      throw Error("Insufficient stock. Record incoming materials first.");
  }
}
export function books(rows: Row[], period: string) {
  const lines: {
    Date: string;
    Reference: string;
    Account: string;
    Debit: number;
    Credit: number;
  }[] = [];
  const invoices = new Map(
    rows
      .filter((r) => r.kind === "Invoices")
      .map((r) => [r.data.Number, r.data.Customer]),
  );
  for (const { kind, data: d } of rows) {
    if (!d.Date || d.Date.slice(0, 7) > period) continue;
    const post = (account: string, value: number) => {
      if (value)
        lines.push({
          Date: d.Date,
          Reference: d.Number || d.Reference || d.Vendor || d.Invoice || kind,
          Account: account,
          Debit: Math.max(0, amount(value)),
          Credit: Math.max(0, amount(-value)),
        });
    };
    const n = amount(+d.Amount),
      t = amount((n * (+d.GST || 0)) / 100);
    if (kind === "Invoices") {
      post("Asset · Receivable / " + d.Customer, n + t);
      post(accounts[9], -n);
      post(accounts[5], -t);
    }
    if (kind === "Payments") {
      post(accounts[0], n);
      post(
        "Asset · Receivable / " + (invoices.get(d.Invoice) || "Unassigned"),
        -n,
      );
    }
    if (kind === "Expenses") {
      post(accounts[11] + " / " + d.Category, d.Credit === "Yes" ? n : n + t);
      if (d.Credit === "Yes") post(accounts[3], t);
      post(accounts[0], -n - t);
    }
    if (kind === "Journal") {
      post(d.Debit, n);
      post(d.CreditAccount, -n);
    }
  }
  lines.sort((a, b) => a.Date.localeCompare(b.Date));
  const balances = new Map<string, number>();
  let profit = 0;
  for (const l of lines) {
    const net = l.Debit - l.Credit;
    balances.set(l.Account, amount((balances.get(l.Account) || 0) + net));
    if (/^(Income|Expense) ·/.test(l.Account) && l.Date.startsWith(period))
      profit -= net;
  }
  const trial = Array.from(balances, ([Account, v]) => ({
    Account,
    Debit: Math.max(v, 0),
    Credit: Math.max(-v, 0),
  }));
  return { lines, trial, profit: amount(profit) };
}
export function matchCSV(
  text: string,
  expected: { date: string; ref: string; value: number }[],
) {
  if (text.length > 1000000) throw Error("Maximum CSV size is 1 MB.");
  const [header, ...lines] = text
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (header.trim().toLowerCase() !== "date,reference,amount" || !lines.length)
    throw Error("Use the three columns shown in the example.");
  const used = new Set<number>();
  const results = lines.map((line, i) => {
    const [date, ref, n, extra] = line
      .split(",")
      .map((x) => x.trim().replace(/^"|"$/g, ""));
    if (
      extra !== undefined ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !ref ||
      !n ||
      !/^-?\d+(\.\d{1,2})?$/.test(n)
    )
      throw Error("Check date, reference and amount on line " + (i + 2));
    const candidates = expected
      .map((x, k) => ({ ...x, k }))
      .filter(
        (x) => x.date === date && amount(x.value) === +n && !used.has(x.k),
      );
    const exact = candidates.filter(
      (x) => x.ref.toLowerCase() === ref.toLowerCase(),
    );
    const hit =
      exact.length === 1
        ? exact[0]
        : candidates.length === 1
          ? candidates[0]
          : null;
    if (hit) used.add(hit.k);
    return {
      date,
      ref,
      value: +n,
      result: hit
        ? exact.length
          ? "Matched"
          : "Review · " + hit.ref
        : "Check statement",
    };
  });
  return [
    ...results,
    ...expected.flatMap((x, i) =>
      used.has(i) ? [] : [{ ...x, result: "Only in UTC" }],
    ),
  ];
}
export function forecast(values: number[]) {
  if (values.length < 3) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const center = (values.length - 1) / 2;
  const slope =
    values.reduce((a, v, i) => a + (i - center) * (v - mean), 0) /
    values.reduce((a, _, i) => a + (i - center) ** 2, 0);
  return {
    prediction: amount(Math.max(0, mean + slope * (values.length - center))),
    slope: amount(slope),
  };
}
