# DNAture checkout and order operations

## Local walkthrough

Use the same Node version and read-only catalog configuration as the storefront. Run `npm run dev:commerce` with the usual Next development server stopped. This selects `simulate`, forces Avify writes off and uses `.dnature/commerce.sqlite`. Keep `BETTER_AUTH_URL` unset locally or set it to the local origin. No bank credentials are needed.

1. Add a product or a guided package and open `/carrito`. Guests use the browser cart. After signing in, choose **Combinar con mi carrito** to import it. Import pets first in Mi DNAture to carry over assignments in the same tab. Otherwise, assign purchased units on the receipt.
2. Choose pickup or delivery in `/checkout`. Pickup is free. The GAM fee is ₡3,500. The store applies the shared volume discount once, then rounds 13% IVA over net merchandise. Outside the GAM, request a quote via WhatsApp. Sending a message is a manual handoff. It leaves the cart intact and does not record a completed payment. WhatsApp links still open the configured business chat in test mode. Do not send test orders.
3. Select an outcome. Try a successful payment, an approved or rejected 3D Secure challenge, a decline, insufficient funds, expiry, an interrupted response, an Avify outage and delayed capture. For a timeout use **Actualizar estado**. For the simulated outage run the job or retry from the staff view. For abandonment leave a challenge pending for five minutes and refresh.
4. Sign in to use `/mi-dnature/direcciones` and `/mi-dnature/pedidos`. A guest receipt needs both its URL and the original browser's HTTP-only purchase cookie. The cookie lasts 30 days from the most recent guest checkout review. The order ID alone grants no access. Guest orders are not automatically claimed by accounts.
5. To exercise staff operations, use a local test account. Set `COMMERCE_STAFF_IDS` to the comma-separated Better Auth user IDs allowed to manage the test store, then restart. Use **Gestionar pedidos** or `/operaciones`. An operator can reconcile, prepare, dispatch or mark ready for pickup, mark delivered, capture, void an authorization or refund a full payment. The staff view shows the most recent 100 orders for the selected mode.

Order items and totals are snapshots. Per-pet assignments are separate and quantity-limited. A purchase does not record consumption or add a medical entry. Reordering verifies prices and stock again before updating the cart. No medical details or payment card fields belong in order notes.

## Verification

- `npm run test:services` runs the server tests. Purchase tests default to in-memory SQLite. Gateway tests stub HTTP and exercise the actual callback handler.
- `npm run test:commerce` builds and starts an isolated local test server on port 3211, uses the E2E SQLite file and supplies a local catalog fixture. It covers guest and signed-in checkout on desktop and mobile Chromium. Run other builds separately.
- For PostgreSQL, provision a disposable empty database, supply its pooled `ACCOUNT_DATABASE_URL`, `BETTER_AUTH_URL` and a unique `BETTER_AUTH_SECRET` of at least 32 characters. Run `npm run account:migrate` before starting the app. To run the purchase suite on that disposable database set `COMMERCE_TEST_DATABASE_URL` explicitly for the command below. It creates synthetic customers, carts, transactions and orders. Never set this variable to a shared or production database.

```sh
node --conditions=react-server --import tsx --test features/orders/tests/server/purchases.test.ts
```

## Environment and rollout

Keep all flags consistent between the build and the server runtime. Redeploy after changes. Set secrets only in the matching deployment environment. No credential in this guide is a public client setting.

| Mode | Use | External effects |
| --- | --- | --- |
| `off` (default) | Existing WhatsApp checkout | No transactional payment flow |
| `simulate` | Local development or isolated preview | Synthetic charges and fulfillment only |
| `sandbox` | BAC merchant testing | PowerTranz staging. Optional Avify test writes only |
| `live` | Verified production pilot | Real authorizations and staff-triggered financial operations. Avify entry and verification are manual |

1. Migrate an isolated PostgreSQL database and verify the backup and restore procedure. Hosted environments require PostgreSQL. For a preview, set `COMMERCE_ISOLATED=true`, a separate account database, unique auth secret, HTTPS auth origin, staff IDs and job secret. An isolation flag is an operator assertion. Check that connection strings and keys really differ. Exercise simulation first.
2. With BAC credentials, use `sandbox` and set `POWERTRANZ_ID`, `POWERTRANZ_PASSWORD`, `POWERTRANZ_PAGE_SET` and `POWERTRANZ_PAGE_NAME`. Generate `POWERTRANZ_TOKEN_KEY` from 32 random bytes encoded in base64. Use a different key for each environment. Configure the exact HTTPS origin in `BETTER_AUTH_URL` and register the callback at `/api/pagos/powertranz` with the bank. The callback includes an attempt ID and random nonce. Ensure there is no hostname redirect and redact query strings, request bodies and secrets in tracing. Never log card data or hosted HTML.
3. Verify [PowerTranz's hosted SPI flow](https://developer.powertranz.com/) with BAC. The pilot expects CRC (188), 3DS, hosted page rendering in a sandboxed iframe, and separate authorization and capture. Verify the browser callback field, status codes, transaction IDs, five-minute window, lookups, duplicate callbacks, expiry, refunds and voids in staging. `POWERTRANZ_OPERATION=auth` is the default. Immediate sale is only an optional sandbox test. A browser return alone cannot mark a payment successful. Unexpected results require review. Confirm the actual merchant supports all these operations before launch.
4. Keep `AVIFY_WRITES=off` unless testing in a separate Avify sandbox with `AVIFY_WRITES=sandbox`, `AVIFY_SANDBOX_KEY` and a positive integer `AVIFY_SANDBOX_LOCATION`. The sandbox adapter uses synthetic customer and shipping details. Verify [Avify's API contract](https://avify.com/docs) for product options, taxes, shipping, order IDs, inventory reservation and release and external payment recording. Resolve the catalog's inactive parent products and zero tax settings against the checkout policy. Test totals must match exactly. The sandbox uses `checkmo` for manual verification, so a created external order still requires operator review. Never decrement stock twice. No automatic live Avify order creation or external paid mutation is enabled.
5. Before a pilot verify merchant approval, pricing, warehouse and delivery policies, HTTPS, staff access, customer account recovery and email verification, monitoring, backups and a documented manual reconciliation procedure. Only then set `COMMERCE_PILOT_VERIFIED=true` in production with `COMMERCE_MODE=live`, `COMMERCE_JOB_SECRET` (at least 32 random characters), and an explicit staff allowlist. Leave `COMMERCE_PUBLIC=false` until staff have completed an approved end-to-end purchase and reversal and the store is ready to accept public orders. Subscription billing, saved cards and replenishment remain out of scope for this release.

## Staff and incident handling

- For a live authorization, compare SKU, quantities, total, currency, delivery and stock. Reserve the order once in Avify. Supply the external order ID when capturing. Void the authorization if it can't be fulfilled. After capture, verify payment and inventory in both systems and confirm the link before preparing the order. Handle releases, returns, inventory and any required invoice changes in Avify manually.
- The Netlify scheduled function calls `POST /api/commerce/reconcile` every five minutes with a bearer secret. Other hosts need the same schedule. Run it manually for preview tests. It checks up to ten attempts per call, expires abandoned sessions, requests transaction status for uncertain results and processes queued Avify work. Failed attempts before order dispatch can retry up to three times. An ambiguous create must be checked against Avify by reference before any manual creation. Never repeat a capture, sale, void or refund on a timeout.
- Monitor failed function invocations and check the staff queue for pending adjustments, old authorizations, unknown payments or paid orders awaiting linkage. Investigate by local reference and transaction ID. The database records transitions in `dn_order_events` and outstanding work in `dn_integration_jobs`. If a bank lookup stays inconclusive, escalate to BAC and reconcile against the merchant statement before further action.
- Optional `POST /api/integrations/avify` accepts a trusted relay, disabled without `AVIFY_RELAY_SECRET` of at least 32 characters. Use a millisecond Unix timestamp in `x-dnature-time` and hex HMAC-SHA256 over `timestamp + "." + rawBody` in `x-dnature-signature`. Payload fields are `event` (create_order or update_order), external `id` and `status`. This is an application-specific envelope. The relay can flag an order for review only.
- To pause new card orders set `COMMERCE_PAUSED=true` while keeping the existing mode, credentials, callbacks, order history and job active. Checkout falls back to WhatsApp. Resolve outstanding authorizations and paid orders before turning the mode off or rotating token keys. The schema is additive and rollback does not require deleting order data.
