# UTC operations guide

Open the dashboard as a company head and scroll to Operations. The existing platform admin role also has head privileges. Editors, employees, viewers and accountants do not receive the new private record types. Existing invoice, expense and GST permissions are unchanged.

## Inventory and manufacturing

Create one inventory item per SKU and enter opening units, cost per unit and a reorder level. Stock movements record receipts and issues. Work orders model one input SKU and one output SKU. Only Completed orders change balances. Reopening an order reverses the effect, subject to available stock.

Balances reflect all saved movements at the entered unit costs. Inventory does not automatically post costs or issue stock for invoices. Enter those movements and journal adjustments separately. Coordinate changes between users. SKU and available-stock checks run in the app and simultaneous writes can conflict. Refresh before making changes.

## Accounts

Ledger shows cumulative balances through the selected month and the income statement for that month. Each invoice debits the customer and credits sales plus output GST. Payments credit the invoice customer and debit Bank. Expenses credit Bank and debit the category and any flagged input GST. Make correcting journal entries for cash payments, supplier credit, stock usage, payroll or other adjustments. Avoid recording the same transaction twice. Check customer names and payment links before relying on balances. This is an editable management ledger without closed periods or statutory certification.

Bank matching and the GST filings comparison accept a simplified monthly CSV. Use plain UTF-8 without thousands separators or commas in references. For bank review, use receipts as positive and expenses as negative. For GSTR-2B review, enter invoice dates, supplier bill numbers and tax amounts. These comparisons run in memory and never post automatically.

```csv
date,reference,amount
2026-04-02,INV-101,1200.00
2026-04-03,VENDOR-B,-540.00
```

Review every result. Date, reference and amount alone do not verify GSTIN, eligibility, transaction identity or filing. See [GST filing guidance](GST-FILING.md).

## Payroll

Select an employee, choose the month and open Payroll adjustments. Enter employee PF and ESI wages and percentages confirmed by payroll, TDS, allowances and other deductions. PF rounds to the nearest rupee and ESI rounds up. Save before printing. A payslip recalculates from attendance and the current inputs. Archive the issued PDF separately. No eligibility, tax regime, employer contributions, remittance or statutory return is calculated automatically.

## Advisor and reminders

The advisor fits a linear trend to 3–12 consecutive completed months of invoiced sales or monthly check-ins. It has no access to external market research. Dashboard card preferences stay on this device. Supplier suggestions use keyword overlap with published directory records. WhatsApp drafts open for individual review and require a user to send them.

## Before connecting external services

Direct filing requires a GST provider agreement, authorized signatory and sandbox testing. Automated bank feeds require an authorized API and account consent. WhatsApp automation requires business onboarding, approved templates, recipient opt-in and pricing review. No automatic external submissions or subscription purchases are enabled.

Workspace JSON contains sensitive business records and excludes stored file contents, authentication data and older audit records. It is not a restore system. Arrange independent security review, verify backups and restore procedures, check email and storage quotas and confirm hosting rights for commercial use before expanding the pilot.
