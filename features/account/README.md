# Mi DNAture

## Local development

Use Node 22.13+ and `npm ci`. Run `npm run dev` and open
[Mi DNAture](http://localhost:3000/mi-dnature). Without an account database
URL, local sign-up creates an ignored SQLite database and random signing key
under `.dnature/`. Keep this directory private. Local Playwright runs use a
separate `e2e.sqlite` file. The public catalog and live quotes need the
existing [commerce integrations](../../docs/integrations.md).

## Hosted setup

1. Supply a dedicated PostgreSQL database or schema. Use its TLS connection
   URL as `ACCOUNT_DATABASE_URL`. A pooled connection is suitable for serverless
   deployments. Keep preview accounts separate from production.
2. Set `BETTER_AUTH_URL` to the site's exact HTTPS origin. Generate a random,
   persistent `BETTER_AUTH_SECRET` for each environment, e.g. with
   `openssl rand -hex 32`. Keep these settings server-side.
3. Run `npm run account:migrate` with those settings and schema creation
   permissions before serving traffic. This applies Better Auth's migrations
   and creates `dn_households` with a foreign key to the auth user.
4. Verify registration, sign-in, a round trip through a pet journal, and logout
   on a staging origin. Set up transactional mail for email verification and
   password recovery before public launch. Both mail flows are currently absent.
   Establish backup, retention and customer data deletion procedures.

Netlify, Vercel and AWS Lambda require PostgreSQL. Missing configuration
prevents account access. Guests can still shop and use the guide.
The local driver uses [Better Auth's SQLite support](https://better-auth.com/docs/adapters/sqlite).
The [Next.js integration](https://better-auth.com/docs/integrations/next)
uses a route handler and server-side session checks.

## Data and experience

- The guide and checkout allow guests to finish without signing up. This
  keeps a separate account decision out of the purchase path, informed by
  [Baymard's checkout research](https://baymard.com/research/checkout-usability).
- The guide collects pet-specific information before pricing, a pattern also
  used by [The Farmer’s Dog](https://www.thefarmersdog.com/faq/). DNAture's
  own [feeding rules](../feeding/README.md) determine eligibility and quotes.
- [PetDesk’s app](https://petdesk.com/products/veterinary-mobile-app) informed
  the health timeline and next-visit display. Owners enter dates, notes,
  vaccines, visits, treatments, weights, milestones and products given. A
  cart addition never counts as consumption. Records have no clinic sync,
  file attachments, automatic medical advice or outbound reminders.
- Signed-in visits to `/mi-dnature`, `/mi-dnature/mis-mascotas` and
  `/mis-mascotas` use the same household. Each pet owns its optional details.
  The latest weight comes from its journal. A birthday determines age when
  known, otherwise the profile can hold an age in years. Saving a profile or
  continuing a guide step does not require access to the pricing catalog.
- Older households gain profile details from saved proposals on read. The
  next revision-checked write persists this upgrade in the existing JSON.
  Answers never saved to a plan, journal or draft cannot be recovered.
- A guest's browser keeps profiles and saved proposals locally. Import is
  explicit and replaces guest IDs with account IDs. Matching questionnaire drafts
  and saved answers transfer even when the customer skips package pricing.
  The server builds quotes from validated profile data. The browser clears the local profile copy after success.
  The browser cart remains shared across sessions on the device.
- Server actions check session ownership, validate mutations and compare
  revisions to prevent stale writes. Each account has one household with
  up to 24 pets and 1,000 journal entries per pet. Changes to pricing or portion
  inputs invalidate the affected proposal. A name or meal count change
  keeps the existing estimate. Customer name and phone are
  editable again at checkout.

## Checks

Run `npm run test:services` for validation and ownership tests. Run
`npx playwright test --project=chromium features/account` for registration,
cross-account isolation, import, saved proposals, journal changes and checkout.
Use test credentials and a non-production environment.
