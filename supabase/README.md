# Tidy CRM backend setup

The frontend is connected to the Supabase project **Cleaning Management Ecosystem**.
The workspace storage migration and Edge Function have now been applied to project
`tuwjrbadsaawtpurtlfj` (December 14, 2026). The function is deployed and reports
`ACTIVE`. A real signed-in save/load cycle still needs to be exercised from the app.

## Deploy

From the repository root, with the Supabase CLI installed:

```sh
supabase login
supabase functions deploy make-server-fbe2fd26 --project-ref YOUR_PROJECT_REF
```

Use the connected project's reference from **Supabase Dashboard → Project Settings**.
`config.toml` maps the function name to the existing server entry point. Do not
deploy the server under a different name: the frontend uses the name above.

The function uses Supabase's provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` environment variables. Never put the service-role key
in frontend code or chat.

Gateway JWT checking is disabled because the handler itself authenticates every
workspace request using `auth.getUser(token)`. All workspace keys are derived from
the authenticated user ID, never a caller-supplied ID. Anonymous users may access
only the health endpoint.

The `kv_store_fbe2fd26` table is provisioned by
`migrations/20261214201300_create_private_workspace_kv_store.sql`. Row-level
security is enabled; `anon`, `authenticated`, and `PUBLIC` have no table grants.
The Edge Function uses the server-only service role key. Do not make this table
public or create client-access policies.

## Verify

1. Open the preview and click **Set up your workspace**.
2. Create an account. If Supabase requires email confirmation, confirm the email
   and then sign in.
3. The new workspace should be empty; sample clients are never imported.
4. Add a client with two properties, add a team member, and schedule a recurring job through an end date.
5. Refresh and verify that these records remain.
6. Open a visit from month view, edit just that visit, and then test an edit
   applied to future visits. Past/completed/cancelled visits should remain unchanged.
7. Start and stop its timer, complete the visit without a cleaning checklist,
   and create an invoice draft. Test automatic draft creation separately.
8. Sign into a different account and verify that no other account's data appears.

## Current boundaries

- This is a CRM foundation, not a production-ready system for sensitive data.
- The sample workspace is temporary and never persisted or copied on signup.
- Persistence is per account. Team profiles are assignment records, not user
  accounts. Shared multi-user permissions, invitations, and concurrent editing
  require a future normalized data model and access-control implementation.
- Jobs now group multiple visits, with daily/weekly/bi-weekly/monthly/custom repeat
  generation through a selected end date (capped at 520 explicit visits), additional individual visits, and
  visit-only or future-visit changes. There is no unbounded background generation.
- Pausing and closing require a reason; closing can create a draft closing invoice.
  Billing setup stores deposits, split schedules, tax, discounts, invoice cadence,
  and draft automation preferences. It never charges or sends without review.
- Clients can own multiple editable properties. Previous client-address records
  are migrated to property records when loaded.
- Admins can edit cleaner profiles and unavailable date ranges, assign multiple
  cleaners, and override availability warnings. Role previews now demonstrate
  Admin, Cleaner/Neat Freak, and Client screens. Cleaner previews include a month
  schedule, visit instructions/checklists, coworker contacts, and client-contact
  relay placeholders. Client previews expose upcoming appointments, assigned
  cleaners, invoice progress, and payment amounts, but hide internal notes and
  client contact details from cleaners. These are test views—not secure,
  separate user accounts. Production cleaner/client access still needs invitations,
  server-enforced roles, row-level authorization, and field filtering.
- Visit timers, manually recorded confirmations, overdue-timer warnings, missed
  confirmation alerts, and 30-day job-ending warnings work in the open admin app.
  They do not send email/SMS/push and
  do not run when the app is closed.
- Notification, morning-confirmation, masked-communication, and card-saving
  checkboxes store preferences only. They do not trigger external delivery or
  collect cards. Email/SMS/telephony providers, server-side jobs, payment consent,
  and webhooks must be implemented before these features are enabled.
- Invoices are downloadable text drafts, not sent invoices or payment requests.
  Payment history can be recorded and related to clients/jobs/invoices, but no
  payment processor is connected.
  Quotes are editable drafts, without sending or customer acceptance.
- Auto-draft billing creates one draft on visit completion; no email or charge is
  sent. Manual/reminder modes flag visits without invoices in the jobs register.
- Vacation-rental checkout, same-day check-in, and guest counts are manual inputs.
  Airbnb, Vrbo, Hospitable, Google Calendar, and inbound-email parsing are not connected.
- Online inquiry capture, messaging, uploads, completion photos, payment collection,
  background checks, lead subscriptions, and ratings are not active.
- The test workspace remains all-access. Basic and Professional are documented
  plan definitions only, without billing, trial activation, or entitlement
  enforcement. The third tier has not been defined.
- No sensitive IDs, tax details, insurance documents, or access codes should be
  collected with this version.

## Local checks

```sh
pnpm exec tsc --noEmit
node --experimental-strip-types --test tests/crm.test.ts
pnpm build
```

The tests cover legacy migration, properties/assignments, recurrence date math,
scoped edits, completion/auto-drafts, action flags, and in-app alerts. They do not
replace browser interaction checks or live Supabase end-to-end verification.