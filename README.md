# UTC | Udyog Trade Center

Run Node 24, npm ci, npm test, then npm run dev. For production builds use npm run build and npm start. Without a Supabase URL the app runs an empty browser-only demo with local administrator capabilities. Never enter confidential data in demo mode. The directory is at / and the workspace is at /?dashboard=1. Each company chooses its own slug for /?site=SLUG. No companies are seeded.

## Connect Supabase and Vercel

1. Run schema.sql once in a fresh Supabase project with Auth and Storage. Enable email links, configure SMTP and allow the application origin and /?dashboard=1 and /?dashboard=new for redirects.
2. Create and verify the platform owner's Auth account. In the SQL editor substitute its verified UUID below, then sign in again to refresh the JWT.

       update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb) || '{"platform":"admin"}'::jsonb where id='OWNER_UUID';

3. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, UTC_EDGE_KEY and SITE_URL in .env.local or Vercel environment settings. Deploy supabase/functions/utc with JWT verification enabled. Set the invitation redirect in that function to your production origin. Import the repository with the Next.js preset and rebuild after setting variables.
4. Sign in by email. Use List your company to register the first company. Pathi enters the Maruthi Toolings details himself. Registration assigns the verified email as Head. The platform admin can also create a company from the workspace picker and invite a Head through Team. Access is based on verified current email. Remove memberships before recycling addresses. Editors manage content, applications, enquiries, expenses and attendance. Employee attendance is matched by email. Accountants manage financial records. Viewer is the read-only CA role. Platform admins have full access across companies.
5. Publish Profile and add Portfolio items via Preview and Publish. Platform admins switch to the submitted workspace, inspect the profile, approve the listing and check GSTIN or Udyam separately against official records before awarding badges. Changes to those identifiers hide their corresponding badges. Refresh the public page to see updates. Images are resized WebP data in the record. Attachments use private Storage with a 4 MB public submission limit.

## Operational limits

This is an MVP. Test sign-in, invitations, RLS, attachment downloads and public submissions against staging before production. npm test uses embedded PostgreSQL with simulated Supabase auth and storage schemas. Configure abuse prevention, upload scanning, backups and retention before opening forms to the public. Large portfolios will need image offloading and pagination. Customer names, invoice numbers and employee emails link records by value. Review dependent records before edits or deletions. The invoice supports one taxable line. Verify GST rates, credit eligibility, place of supply, rounding and due dates with a CA. The app tracks filings manually and exports CSV. It does not file returns.

## Research and design decisions

- [Protolabs](https://www.protolabs.com/services/injection-molding/) and [Xometry](https://www.xometry.com/capabilities/injection-molding-service/) emphasize process, material, tooling choices and CAD-based quotes. The portfolio captures cavities, steel and material. The RFQ form accepts drawings.
- [Protolabs Network](https://www.hubs.com/injection-molding/), [RapidDirect](https://www.rapiddirect.com/services/injection-molding/) and [Fictiv](https://www.fictiv.com/injection-molding) separate examples from capabilities. Services and galleries have independent publication controls.
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage](https://supabase.com/docs/guides/storage/security/access-control) informed separate row and file policies. Server-side public queries restrict company, content kind and publication status.
- The official [GSTR-1](https://tutorial.gst.gov.in/userguide/returns/GSTR_1.htm) and [GSTR-3B](https://tutorial.gst.gov.in/userguide/returns/GSTR3B.htm) FAQs distinguish outward supplies from liability and input credit. Dashboard estimates subtract flagged input credit from output tax within the selected month.


## UTC rollout

The owner brief combines IndiaMART-style category discovery and TradeIndia-style storefronts with a Vyapar-style business workspace. Search includes published portfolio specifications. The directory lists approved companies with published profiles. Results are server-rendered per request with client-side filters. Featured ordering is manual. Use an empty development Supabase project for this initial schema.

Set SITE_URL to the origin without a trailing slash. Enable signup for magic links. In local demo mode any browser user can approve their own local test data. Real approval depends on server-controlled platform metadata. The local demo and hosted database do not synchronize.

The current release has WhatsApp contact links only. Phone OTP, outbound alerts, Tally XML and native Excel integration, automated verification, paid plans and filing integrations remain future work. The current directory fetches published records within the Supabase response limit. Add server-side search, pagination and image storage for larger catalogs. Configure backups and test restoration before onboarding companies.

On Vercel configure all four environment variables before building. Use the Supabase publishable key or legacy anon key for NEXT_PUBLIC_SUPABASE_ANON_KEY. Set UTC_EDGE_KEY to the legacy anon JWT for the Edge gateway. Keep service role keys inside Supabase. Use HTTPS origins without trailing slashes. Keep preview credentials separate from production. With Vercel system variables enabled, incomplete configuration stops the build.

## Business check-ins

Company heads can select a business type or supply their own, save dated answers and track monthly sales less expenses. The choices in industries.ts are practical directory labels, not formal NIC codes. Check-ins use the existing private entries policies and do not appear in the published content allowlist. Quick review arithmetic and next steps use deterministic rules.

Follow-up questions use a small TF-IDF text classifier running on the UTC server. It matches English descriptions against curated industry examples. Only the type, goal and short description are sent to this endpoint. It does not query company records or send prompts to another provider. Owners decide which questions to include. There is no paid inference dependency or generative model.

## Sign in with Google

Use a Google Cloud OAuth Web client dedicated to UTC. Configure the consent screen with the basic email, profile and openid scopes. Set the JavaScript origin to the production HTTPS origin and the redirect URI to the exact callback displayed by Supabase Auth for this project. Enter the client ID and secret in Supabase Auth → Providers → Google. Never commit the secret or place it in a public environment variable. Keep email verification enabled. If the OAuth app is in testing, add authorized testers or complete publication before launch.

Set Supabase Site URL to the production origin and explicitly allow both return paths listed above. The login component checks the public Supabase settings on page load and offers Google only when enabled. Existing members must use the email associated with their company. Supabase persists sessions in the current browser. Email links opened in a different browser or private tab cannot share that storage. Signing out ends this browser session.

For isolated tests use NEXT_PUBLIC_SUPABASE_URL=https://auth-test.supabase.co and NEXT_PUBLIC_SUPABASE_ANON_KEY=testing-only at build and start, run on port 3365 and execute `node auth.e2e.mjs`. Playwright simulates auth and company data. Verify the actual Google consent and callback separately after configuration.
