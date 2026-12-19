# Guided feeding and package estimates

Entry point: the initial guided pet questionnaire continues to
`/mi-dnature/mis-mascotas`. Existing names, species and breeds are reused. The
welcome introduces the saved pets and their breed illustrations. Each dog then
moves through Datos esenciales, Su día a día, and Últimos detalles beside a
sticky profile. Users can switch pets, review/edit the complete profiles, and
then request the daily portion and four independently priced alternatives.
Guest answers and the current step persist per tab, bound to each pet identity.
Signed-in customers start from the saved profile. Each submitted step
updates the pet even before a quote is requested. The server resolves the
selected pet by ID and calculates from its profile and latest journal weight.
The proposal stores the inputs used at calculation time.
Meals per day are optional: a blank answer returns no per-meal breakdown. Cats have a direct review
path without being assigned a dog's formula.

## Source analysis

The storefront calls `@dnature/feeding-engine` for daily portions and the four
packages. The source lives in `dnature_website/src/features/quotations/engine`
and is maintained with the sales application.

- Adult portions use weight, neutering, body condition, activity and a calculator
  size band (up to 4 kg, up to 25 kg, over 25 kg). Percentages are multiplied by
  body weight to obtain grams. Those bands are intentionally distinct from the
  product eligibility bands. Missing table combinations return a review result.
- Practical rounding happens once, before purchasing or splitting the portion.
  The original calculated and practical quantities remain visible.
- Base: complete mixture + eggs. Funcional adds the supplement/probiotic and snack
  kits. Masticación replaces at most 20% of the daily mixture with formula
  complements. Premium combines those additions. These are merchant package
  rules, not a general claim of nutritional completeness for every individual.
- Complete recipes cover at least 80% of the formula. Wild is quoted at 100% and
  cannot silently be used in an option requiring extra formula complements.
- Eligibility uses source-bound species, age, size, ingredient, breed/anatomy,
  withdrawal, uncertainty and risk policies. Dose rules validate source cells;
  changed or missing facts cannot become automatic dose instructions.
- Real presentations, current price and finite inventory determine quantities.
  Rotation uses consecutive days. The source conservation planner checks mixture
  containers over the serving calendar; buying enough grams alone is insufficient.
- Each alternative shows the price for that package as a standalone order.
  The family planner combines selected packages before applying one volume
  discount. Avoid summing the independent estimates to price a family order.

## Family purchases

For two or more eligible profiles, choose one tier for each included dog and
one common duration. `POST /api/feeding/quote` accepts either the existing
`{ days, pets }` preview or `{ days, selections: [{ pet, choice }, ...] }`.
Selections are distinct, use the public intake guard and support only the four
standard packages. No caller can supply prices, discounts or manual overrides.

The engine recalculates portions and serving calendars together, pools compatible
products and checks the whole purchase against stock. It compares a valid
standalone basket on the same order after discounts so crossing a threshold
does not silently raise the price. The savings figure compares gross merchandise
before the order discount and IVA. The checkout validates all current products
and prices again. Shared containers are household units. Only units for one pet
get an individual cart assignment.

## Adaptation and improvements

The npm manifest pins a versioned tarball under `vendor/`. Each release uses the
sales workspace package version for its calculation revision. After bumping that
version in `dnature_website`, run `npm pack --workspace @dnature/feeding-engine --pack-destination ../dnature_next/vendor`
there. In this repository run `npm install ./vendor/dnature-feeding-engine-<version>.tgz`
and `npm run engine:check`. Replace the previous tarball and commit the new one
with both npm manifests. The prebuild check compares the installed revision and
lockfile, plus the sales workspace version when both repositories are present.
With sales dependencies installed, the check also compiles that source in memory
and compares the actual rules and catalog to catch changes without a version bump.

Quote responses and saved plans carry `engineVersion` separately from the API
format version. Older plans still supply profile answers. A new quote recalculates
their packages when the revision is missing or differs.

The versioned engine exports `onlineBindings` and `createOnlineCatalogSnapshot`.
Both channels require the same published parent SKU, reviewed Avify name,
workbook row and presentation. Online quotes use global Avify identities, prices
and statuses, with stock from the approved warehouse (1815). Only active,
positively priced offers with sufficient finite stock after reservations qualify.
An unpublished product cannot complete a package. Assisted sales can deliberately
select a wider assortment and identify those products separately.

Run `npm run catalog:audit` to compare the live providers and all source rows, or
`npm run --silent catalog:audit -- --json` for machine-readable output.
The command is read-only. Missing or changed bound identities fail validation.
See [pending editorial entries](../../docs/catalog-publication.md) for the two
priority products. Their checked-in test data simulates publication without
changing CMS state.

Both quote shapes include `catalogRevision`, `inventoryAt`, `calculatedAt` and
`assortment`. Referrals that skip commerce have no inventory time. Structured
`commercialIssues` accompany the existing messages. Package additions repeat
the quote with its validated answers before checking merged cart quantities.
Any change in price, purchases or portions requires another confirmation.
A quotation does not reserve stock.

`POST /api/feeding/quote` validates every input, rejects client prices/overrides,
limits payload size, loads one fresh catalog snapshot, and returns `no-store`.
The existing checkout `orderTotals` supplies whole-colón rounding and 13% IVA.
Delivery remains excluded and labeled. Incomplete packages show a partial subtotal
and their missing requirements, never a complete-package price or purchase CTA.
The results view focuses on one pet at a time, with breed artwork, the daily
portion and profile facts. Four open comparison columns summarize the actual
quoted product roles, the period total and an approximate daily cost. Product
quantities, tax breakdowns, usage notes and pending requirements remain available
through native disclosures. On phones, a compact radio group compares the four
prices and displays one package at a time; larger screens show aligned columns.
Both layouts support keyboard use.
Complete packages can be added to the cart as a single operation. The store
merges duplicate SKUs, checks the combined quantities and expected prices
against fresh inventory and saves only if the previous cart is still current.
Older proposals without parent SKUs need a new estimate before adding to cart.

Ready packages offer a WhatsApp enquiry containing that pet's package, quantities,
estimate and tax. Incomplete packages offer a review enquiry explicitly identifying
the partial total and pending requirements. These links only open a customer-controlled
draft; they do not send messages, place an order, charge or add products to the cart.
Catalog failures return a retryable error and preserve input.

The public flow retains conservative individual review for growth, health
conditions, gestation/lactation, known or unknown allergies, and unsupported
portion-table combinations. The authenticated source's adviser override is not
exposed here. The breed policy still excludes unsupported chewing products when
anatomy is unknown. Age, weight, body condition, activity, neutering, health,
allergy status, goal, behavior and anatomy are explicit answers. Meals only split
the displayed estimate; they do not multiply the daily quantity.

For guests, in-progress answers stay in session storage. After a successful estimate, each
pet's validated feeding answers, portion or review status, package period, and
dated quote are saved through `lib/saved-feeding-plans.ts`. These records live
in local storage and are linked to the existing pet IDs. Returning visits open
Mis mascotas and read the records without calling the quote API. Package details
show the date of the saved quote and direct the customer to confirm its terms.

The guest dashboard lets users complete or edit one pet independently.
They can also request updated pricing without changing any answers. A name or meal
count change can reuse the saved proposal. Changes to feeding inputs request a
new estimate for that pet. A change of species or breed invalidates the saved
proposal. The personalized route inherits the `/mi-dnature` noindex policy.

## Nutrition scope

The retained weight-percentage formula is DNAture's merchant estimate, not a
validated universal calorie prescription. A calorie-based replacement would need
verified energy density for each recipe and a separately approved clinical rule.
The UI identifies the estimate and encourages professional review of the animal's
response. [WSAVA nutrition guidance](https://wsava.org/global-guidelines/global-nutrition-guidelines/)
provides assessment tools and starting points; it does not validate this brand's
specific gram percentages or package compositions.

## Verification

Run `npm run test:services` to replay the December 18 catalog snapshot.
The matrix covers ten weights, two periods and four packages. It checks both
online quote paths, cart validation and checkout totals. In this fixture,
50 of 80 packages are ready with the published assortment. Simulating both
priority publications raises that count to 59 without changing the original
50 subtotals. These counts describe the fixture and may change with live stock.

With live read credentials configured, run
`DNATURE_LIVE_CATALOG=1 npm run test -- features/feeding/tests/e2e/feeding-results.spec.ts --workers=1 --project=chromium --project=mobile-chromium`
to check the saved-plan refresh and cart flow. The test stops at the cart.

Server tests cover the source's golden portion cases, invalid input, special-case
review, SKU binding, real-price adaptation, stock failure, four packages, preserved
ration, practical rounding and IVA. Browser checks cover guided
handoff, multiple pets, successful live-catalog calculation, error/retry, back and
refresh, cat-only flow, keyboard forms, narrow viewports and noindex behavior.
