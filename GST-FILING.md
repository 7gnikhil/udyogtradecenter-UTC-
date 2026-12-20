# Filing GST returns with UTC

UTC currently provides a manual tracker, a rough sales tax less flagged purchase tax estimate, and a CSV for review. The CSV cannot be uploaded as a signed return. The Filed selection and ARN are entered by the user. UTC does not verify them with GSTN.

## Current workflow

1. Confirm the GSTIN, registration type, filing frequency and return period in the [GST portal](https://services.gst.gov.in/services/login). Check the portal for due dates and applicable extensions.
2. For a regular taxpayer, reconcile outward supplies, invoice amendments, credit and debit notes, tax rates, place of supply and HSN summaries before preparing [GSTR-1](https://tutorial.gst.gov.in/userguide/returns/GSTR_1.htm).
3. Review the portal's [GSTR-3B](https://tutorial.gst.gov.in/userguide/returns/Create_and_Submit_GSTR3B.htm) summary with the books and GSTR-2B. Check eligible input credits, reversals, reverse charge, interest and late fees. A purchase flag alone cannot establish eligibility. Check ledgers and offset liabilities as applicable.
4. Review each return with the authorized signatory, use the applicable DSC or EVC filing method on the portal, and verify the filing status. Record the acknowledgement reference number in UTC after success. Retain the official acknowledgement.

## Direct submission from UTC

The GST portal's GSTR-1 FAQ describes filing through application software providers via GST Suvidha Providers (GSPs). An example of a [provider's GSTR-3B API workflow](https://developer.sandbox.co.in/api-reference/gst/compliance/guides/taxpayer/gstr-3b/overview) illustrates the integration work. Free production filing access has not been confirmed. No provider has been contracted or enabled.

Before enabling direct filing, select a provider with confirmed production return filing coverage and pricing. Test in its sandbox. Validate GSTIN ownership per workspace and obtain taxpayer authorization. Store provider secrets on the server and scope each session to the authorized company and GSTIN. Do not collect portal passwords or log OTPs.

Add structured invoice lines, GSTINs, place of supply, tax breakdowns, amendments, credit notes and reconciliation. Validate against the applicable return schema, reconcile with portal data, and require a reviewed preview and explicit signatory approval before filing. Track submission references and check status before retrying timeouts to prevent duplicate submissions. Keep a per-company audit trail and label filings verified only after confirmation from the provider or portal.
