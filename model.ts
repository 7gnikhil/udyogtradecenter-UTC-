export type Row = {
  id: string;
  kind: string;
  company_id: string;
  data: Record<string, string>;
  created_at: string;
};
export const fields: Record<string, string> = {
  Profile:
    "Name Category City About Address Phone Email Stats GSTIN Udyam Certifications Image Status",
  Portfolio: "Title Sector Cavities Material Steel Image Status",
  Services: "Title Details Image Status",
  Gallery: "Title Image Status",
  News: "Title Details Image Status",
  Jobs: "Title Location Details Status",
  Enquiries: "Name Subject Quantity Phone Email Details Status File",
  Applications: "Name Subject Email Details Status File",
  Employees: "Name Email Role Department Phone Joining Salary File",
  Attendance: "Employee Date Status",
  Customers: "Name GSTIN Address Email Phone",
  Quotations: "Number Customer Date Description Amount GST Supply",
  Invoices: "Number Customer Date Due Description HSN Amount GST Supply",
  Payments: "Invoice Date Amount Reference",
  Expenses: "Vendor Bill Category Date Amount GST Credit File",
  "GST filings": "Return Period Due Status ARN",
  Inventory: "SKU Name Unit Opening Cost Reorder",
  "Stock movements": "Date SKU Direction Quantity Reference",
  Manufacturing:
    "Order Date Material Consumed Product Produced Stage Reference",
  Journal: "Date Debit CreditAccount Amount Reference",
  Team: "Email Role",
  Companies: "Name Slug",
  "Audit log": "Action Target Actor",
};
export const web = Object.keys(fields).slice(0, 6);
export const day = (date = new Date()) =>
  new Date(+date + 19800000).toISOString().slice(0, 10);
export function month(offset = 0, base = day().slice(0, 7)) {
  return new Date(Date.UTC(+base.slice(0, 4), +base.slice(5) - 1 + offset, 1))
    .toISOString()
    .slice(0, 7);
}
export const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const tax = (d: Row["data"]) =>
  Math.round(+d.Amount * (+d.GST || 0)) / 100;
export const total = (d: Row["data"]) => +d.Amount + tax(d);
export const statuses = ["New", "Quoted", "Won", "Lost"];
export const categories = [
  "Manufacturing",
  "Tooling & Moulds",
  "Packaging",
  "Pharma",
  "Automotive",
  "Agro",
  "Electrical",
  "Services",
];
export const blank = {
  company_id: "",
  name: "",
  slug: "",
  approved: false,
  featured: false,
  gst_checked: "",
  udyam_checked: "",
};
export function gstSummary(rows: Row[], period: string) {
  let output = 0,
    input = 0;
  for (const { kind, data: d } of rows) {
    if (!d.Date?.startsWith(period)) continue;
    if (kind === "Invoices") output += tax(d);
    if (["Sales return", "Credit note"].includes(kind)) output -= tax(d);
    if (d.Credit === "Yes") {
      if (["Expenses", "Purchase bill"].includes(kind)) input += tax(d);
      if (["Purchase return", "Debit note"].includes(kind)) input -= tax(d);
    }
  }
  return { input, output, payable: Math.max(0, output - input) };
}
