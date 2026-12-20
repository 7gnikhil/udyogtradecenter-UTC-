# Billing & stock

Company heads can open Billing & stock in the Company menu. Create inventory SKUs first. The original Sales section remains available for free-text invoices. Use the Billing register for itemized counter sales and their payments. Existing company-head and platform administrator permissions apply. Accountants with traditional invoice access do not have access to new private adjustments. Use the head's ledger for adjusted balances.

## Document workflow

* Sales and purchase orders and delivery challans record intent or paperwork. Create an invoice or purchase bill from the register when the goods are sold or received. Only the bill or invoice posts. A conversion copies the original lines, so check the register before billing a second time.
* POS invoices reduce stock and debit customer receivables. Confirm a bank or UPI receipt before checking Payment received. Leave that unchecked to show a payment QR on an unpaid invoice. Record later receipts in Sales → Payments. A scan or app launch does not confirm payment.
* Purchase bills add stock and create supplier liabilities. Flag eligible input credit after reviewing the bill. Stock on hand uses the inventory unit cost. The ledger uses actual purchase values. Post cost of sales and supplier settlement adjustments separately. The sales forecast still uses gross invoice activity.
* Returns restore or remove stock and reverse value. Credit notes adjust customer balances and debit notes adjust supplier balances without moving stock. Do not issue a second adjustment for a return already recorded. Use original batch, price, GST and quantity. Check credits owed on already paid invoices separately.
* Use one GST rate per document. Separate items by rate. The review file is not a government upload schema. Generate the IRN and e-way bill through the official portals where applicable. Store the returned references for review. UTC does not authenticate them.
* Inventory opening balances, regular movements and production use Main without a batch. A receipt or transfer can create another named location. Select an available lot for subsequent sales and transfers. Expiry is checked against invoice date. Coordinate writes between counters. Stock and document validations in the browser cannot prevent all concurrent changes.

## Printing and scanning

Set a template, accent, footer and verified UPI address in Print setup. Printing uses the current company profile and design. Archive issued PDFs separately. Generate Code 128 labels for ASCII SKUs from Warehouses. Use a keyboard scanner followed by Enter or a supported browser's BarcodeDetector photo option. Review the unit price, which starts at inventory cost.

## Offline use and recovery

Only enable local snapshots on a trusted device. Open Billing & stock online first. While the screen stays loaded, loss of connectivity allows new documents to queue for sync. Check the sync message before closing. Reopen the same workspace and use Sync pending records for any remaining queue. Other pages reflect synced data. Local snapshots refresh while this module is mounted. They are unencrypted browser data scoped by company and user, subject to device limits, and can be cleared by the browser. Download an independent copy regularly. Restoration adds missing IDs only. It cannot recover attachments, replace changed records or roll back the entire database.

## Tally XML

The monthly export groups same-date, same-reference postings into accounting journal vouchers. Use distinct references, create matching ledgers in Tally and test in a copy first. Import reads balanced ledger entries from voucher XML into journal pairs. It does not import Tally inventory, rewrite tax settings or create invoices. Review amounts and account names before confirming. Avoid re-importing exported sales as additional journals. Test against your Tally release before using with real books.

## Automation

Run npm test for database policy and calculation checks. For browser automation, build with no production credentials, start the local demo with npm start -- -p 3345 and run npm run test:billing. Set CHROMIUM_PATH if Chromium is installed elsewhere. The tests use isolated browser contexts and synthetic data.
