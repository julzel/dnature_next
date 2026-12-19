import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuote, builderProfileSchema, engineVersion } from "@dnature/feeding-engine";
import { productSchema } from "@dnature/feeding-engine/avify";
import { prepareProducts } from "@dnature/feeding-engine/catalog";
import source from "@dnature/feeding-engine/catalog-source";
import { calculateDailyPortion, calculatePortion, type PortionProfile } from "@dnature/feeding-engine/portion";
import { estimateDailyPortion } from "../../lib/daily-portion";
import { calculateQuote, createFeedingQuote } from "../../server/quote";
import { calculateHousehold } from "../../server/household-quote";
import { householdQuoteSchema, type HouseholdRequest } from "../../lib/intake";
import { assignPackage, mergePackage } from "../../lib/package-cart";
import { prepareOrder } from "@/features/checkout/server/prepare-order";
import { emptyCheckout, orderTotals } from "@/features/checkout/lib/checkout";
import { quotationCatalog } from "../../server/catalog-adapter";
import { quoteRequestSchema, reviewReason, type QuoteRequest } from "../../lib/intake";
import { answersFromPlans, planSchema, plansFromQuote, reusablePlan } from "../../lib/saved-feeding-plans";
import golden from "../fixtures/legacy-portions.json";
import { onlineBindings as bindings } from "@dnature/feeding-engine/catalog";
import reference from "@/features/catalog/data/product-reference.generated.json";
import type { CatalogProduct } from "@/features/catalog/types/catalog";

const pet = { id: "luna", name: "Luna", species: "dog", breed: "Labrador Retriever", age: 3, weight: 20, lifeStage: "adult", neutered: "yes", body: "ideal", activity: "normal", health: "healthy", allergyStatus: "no", goal: "wellness", behavior: "calm", brachycephaly: "no", meals: 2 } as const;
const request: QuoteRequest = { days: 28, pets: [pet] };
function products(): CatalogProduct[] {
  return bindings.filter(binding => binding.avifyName).map((binding) => {
    const labels = binding.row === 66 ? ["10 unidades"] : binding.row === 15 ? ["500ml", "1L"] : binding.row === 74 ? ["6 capsulas"] : [72, 75, 95, 119].includes(binding.row) ? ["20g"] : ["200g", "500g", "1kg"];
    return { sku: binding.sku, reference: reference.rows.find((row) => row.row === binding.row)!.reference as NonNullable<CatalogProduct["reference"]>,
      commerce: { id: binding.sku, sku: binding.sku, name: binding.avifyName!, status: "active", price: 1000, salePrice: null, qty: 1000, slug: null, type: "variable", description: null, categories: [],
        children: labels.map((label, index) => ({ id: `${binding.sku}-${index}`, sku: `${binding.sku}-${index}`, name: label, status: "active", price: 1000 + index * 1000, salePrice: null, qty: 1000 })) },
      editorial: { id: binding.sku, fields: { productName: binding.sourceName, urlSlug: `producto-${binding.row}` }, images: [] } };
  });
}

test("all legacy portion golden cases remain compatible; invalid weights fail", () => {
  for (const fixture of golden.cases) assert.equal(calculatePortion(fixture.input as PortionProfile), fixture.expected);
  for (const weight of [NaN, Infinity, 0, -1, 101]) assert.equal(calculatePortion({ ...golden.cases[0].input, weight } as PortionProfile), null);
});

test("quotes record the engine revision and older plans keep their answers without reusing stale calculations", () => {
  const quote = calculateQuote(request, products());
  assert.equal(quote.engineVersion, engineVersion);
  const [plan] = plansFromQuote(quote, request.pets);
  assert.equal(plan.engineVersion, engineVersion);
  assert.ok(reusablePlan(pet, [plan]));
  for (const previous of [undefined, "internal-package-builder-v1.27.1"]) {
    const old = planSchema.parse({ ...plan, engineVersion: previous });
    assert.equal(answersFromPlans([old])["luna.weight"], "20");
    assert.equal(reusablePlan(pet, [old]), undefined);
  }
});

test("the packaged engine uses the small-dog snack kit through 10 kg for both quote periods", () => {
  // Supply the missing snack in the test inventory without changing storefront bindings.
  const snack = prepareProducts(source.records).find((row) => row.row === 50);
  assert.ok(snack);
  const items = quotationCatalog(products()).filter((item) => item.catalog.row !== snack.row);
  items.push({ catalog: snack, avify: productSchema.parse({ sku: "test-50", name: snack.name, status: "active", price: 1000, qty: 10 }) });
  for (const days of [14, 28] as const) {
    for (const weight of [10, 10.01]) {
      const profile = builderProfileSchema.parse({ ...pet, weight, neutered: true, allergies: [] });
      const quote = buildQuote({
        pets: [{ id: pet.id, name: pet.name, profile, selected: {}, extras: [], varietyLevel: "medium" }],
        options: { days, firstPurchase: false, complementPercent: 20, supplementMode: "period" },
        catalog: { items }, catalogState: "ready",
      });
      for (const id of ["functional", "premium"]) {
        const pack = quote.pets[0].result?.packages.find((item) => item.id === id);
        assert.ok(pack?.ready, `${id}, ${days} days, ${weight} kg`);
        assert.equal(pack.lines.some((line) => line.item.catalog.row === snack.row), weight === 10);
      }
    }
  }
});

test("strict input validation rejects injected prices, invalid values and duplicate profiles", () => {
  assert.equal(quoteRequestSchema.safeParse(request).success, true);
  for (const input of [{ ...request, days: 30 }, { ...request, prices: [] }, { ...request, pets: [pet, pet] }, { ...request, pets: [{ ...pet, weight: "20" }] }, { ...request, pets: [{ ...pet, neutered: "false" }] }]) assert.equal(quoteRequestSchema.safeParse(input).success, false);
});

test("special profiles get a review without catalog access or a fabricated ration", async () => {
  for (const change of [{ health: "condition" }, { health: "unsure" }, { health: "reproductive" }, { lifeStage: "growing" }, { age: .9 }, { allergyStatus: "yes" }, { allergyStatus: "unknown" }]) {
    const input = quoteRequestSchema.parse({ ...request, pets: [{ ...pet, ...change }] });
    assert.ok(reviewReason(input.pets[0]));
    const result = await createFeedingQuote(input);
    assert.equal(result.pets[0].dailyGrams, null);
    assert.deepEqual(result.pets[0].packages, []);
  }
  const cats = await createFeedingQuote({ days: 14, pets: [{ id: "milo", name: "Milo", species: "cat", breed: "Mestizo" }] });
  assert.match(cats.pets[0].review!, /gato/);
});

test("catalog adapter respects inspected bindings and current commerce price/stock", () => {
  const catalog = products();
  const first = catalog[0];
  first.commerce.children[0].salePrice = 700;
  assert.equal(quotationCatalog(catalog)[0].avify.children[0].price, 700);
  assert.equal(quotationCatalog([{ ...first, sku: "unbound" }]).length, 0);
  assert.equal(quotationCatalog([{ ...first, reference: undefined }]).length, 0);
  first.commerce.status = "inactive";
  assert.equal(quotationCatalog([first])[0].avify.status, "inactive");
  first.commerce.children[0].status = "inactive";
  assert.equal(quotationCatalog([first])[0].avify.children[0].status, "inactive");
});

test("four packages preserve daily serving, calculate real containers and include IVA", () => {
  const result = calculateQuote(request, products());
  const dog = result.pets[0];
  assert.equal(dog.dailyGrams, 600);
  assert.deepEqual(dog.packages.map((pack) => pack.name), ["Base", "Funcional", "Masticación", "Premium"]);
  assert.equal(dog.packages[0].ready, true);
  assert.equal(dog.packages[1].ready, true);
  for (const pack of dog.packages) {
    assert.equal(pack.mixDailyGrams + pack.complementDailyGrams, 600);
    assert.ok(pack.complementDailyGrams <= 120);
    assert.equal(pack.subtotal, Math.round(pack.lines.reduce((sum, line) => sum + line.price * line.quantity, 0)));
    const net = pack.subtotal - (pack.discount ?? 0);
    assert.equal(pack.iva, Math.round(net * .13));
    assert.equal(pack.total, net + pack.iva);
    assert.equal(pack.total, orderTotals(pack.lines, "", "").total);
    for (const line of pack.lines) { assert.ok(Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 1000); assert.match(line.href, /^\/producto\/producto-/); }
  }
  const shorter = calculateQuote({ ...request, days: 14 }, products());
  assert.equal(shorter.pets[0].dailyGrams, 600);
  assert.ok(shorter.pets[0].packages[0].total < dog.packages[0].total);
  assert.ok(!JSON.stringify(result).includes('"raw"'));
});

test("package estimates use the shared practical portion for the same profile", () => {
  const answers = { ...pet, weight: 8.5, activity: "calm" } as const;
  const portion = calculateDailyPortion({ ...answers, neutered: true }, request.days);
  assert.deepEqual(portion, { rawDailyGrams: 212.5, dailyGrams: 220 });
  const dog = calculateQuote({ ...request, pets: [answers] }, products()).pets[0];
  const preview = estimateDailyPortion(answers, request.days);
  const pack = dog.packages.find(item => item.complementDailyGrams > 0)!;
  assert.deepEqual(preview, { dailyGrams: dog.dailyGrams, mixDailyGrams: pack.mixDailyGrams, complementDailyGrams: pack.complementDailyGrams });
  assert.equal(estimateDailyPortion({ ...answers, health: "condition" }), null);
  assert.equal(dog.rawDailyGrams, portion!.rawDailyGrams);
  assert.equal(dog.dailyGrams, portion!.dailyGrams);
  assert.equal(dog.packages.length, 4);
  for (const pack of dog.packages) {
    assert.equal(pack.mixDailyGrams + pack.complementDailyGrams, portion!.dailyGrams);
  }
});

test("missing or exhausted products leave four explicitly incomplete packages", () => {
  const unavailable = products().map((product) => ({ ...product, commerce: { ...product.commerce, qty: 0, children: product.commerce.children.map((variant) => ({ ...variant, qty: 0 })) } }));
  const result = calculateQuote(request, unavailable);
  assert.equal(result.pets[0].packages.length, 4);
  for (const pack of result.pets[0].packages) { assert.equal(pack.ready, false); assert.ok(pack.issues.length > 0); assert.equal(pack.total, 0); }
  const unusual = calculateQuote({ days: 28, pets: [{ ...pet, body: "overweight", activity: "active" }] }, products());
  assert.equal(unusual.pets[0].dailyGrams, null);
  assert.ok(unusual.pets[0].review);
});

test("optional meal count preserves the daily ration without assuming a schedule", () => {
  const withoutMeals = quoteRequestSchema.parse({ ...request, pets: [{ ...pet, meals: undefined }] });
  const result = calculateQuote(withoutMeals, products());
  assert.equal(result.pets[0].meals, null);
  assert.equal(result.pets[0].dailyGrams, 600);
  assert.equal(result.pets[0].packages.length, 4);
  assert.equal(quoteRequestSchema.safeParse({ ...request, pets: [{ ...pet, meals: 0 }] }).success, false);
});

test("a whole package uses one live validation, merges identical SKUs and rejects partial or stale selections", async () => {
  const { validateCart } = await import("@/features/cart/server/validate-cart");
  const catalog = products();
  const pack = calculateQuote(request, catalog).pets[0].packages[0];
  const first = pack.lines[0];
  const requests = mergePackage([], { ...pack, lines: [...pack.lines, first] });
  assert.equal(requests[0].quantity, first.quantity * 2);
  assert.equal(requests[0].parentSku, first.parentSku);
  let calls = 0;
  const result = await validateCart(requests, async () => { calls++; return catalog; });
  assert.equal(calls, 1);
  assert.equal(result.ok, true);
  assert.throws(() => mergePackage([], { ...pack, ready: false }));
  assert.ok(result.ok);
  assert.throws(() => mergePackage([{ ...result.items[0], price: first.price + 1 }], pack));
  const changed = await validateCart([...requests.slice(1), { ...requests[0], expectedPrice: 1 }], async () => catalog);
  assert.equal(changed.ok, false);
  assert.equal("items" in changed, false);
});

const family: HouseholdRequest = {
  days: 28,
  selections: [
    { pet: { ...pet, weight: 10, breed: "unknown" }, choice: "base" },
    { pet: { ...pet, weight: 18, breed: "unknown", id: "moka", name: "Moka" }, choice: "base" },
  ],
};

test("a household buys shared containers once, preserving portions and the sales price through checkout", async () => {
  const catalog = products();
  const quote = calculateHousehold(family, catalog);
  assert.equal(quote.ready, true);
  assert.deepEqual(quote.portions.map(portion => portion.mix), [300, 550]);
  assert.equal(quote.mixes.reduce((n, mix) => n + mix.required, 0), 850 * 28);
  assert.equal(quote.mixes.reduce((n, mix) => n + mix.remaining, 0), 100);
  assert.equal(quote.packagingSavings, 10000);
  assert.deepEqual(quote.totals, { subtotal: 77000, discount: 2310, iva: 9710, total: 84400, delivery: null });
  const items = mergePackage([], quote);
  assert.equal(new Set(items.map(item => item.sku)).size, items.length);
  const customer = { ...emptyCheckout, name: "Ana", phone: "88888888", fulfillment: "pickup" as const };
  const draft = await prepareOrder({ items, customer }, async () => catalog);
  assert.ok(draft.ok);
  assert.deepEqual(draft.order.totals, { ...quote.totals, delivery: 0 });
  assert.match(draft.order.message, /Descuento por monto −₡2 310/);
  const cart = assignPackage(draft.order.items, [], quote);
  assert.ok(cart.every(item => !item.allocations?.length));
  const target = items[0];
  const variant = catalog.find(p => p.sku === target.parentSku)!.commerce.children.find(v => v.sku === target.sku)!;
  variant.price = target.expectedPrice + 1;
  assert.equal((await prepareOrder({ items, customer }, async () => catalog)).ok, false);
  variant.price = target.expectedPrice;
  variant.qty = target.quantity - 1;
  assert.equal((await prepareOrder({ items, customer }, async () => catalog)).ok, false);
});

test("mixed package families retain per-pet choices, combined stock checks and one discount", () => {
  const catalog = products();
  const input = structuredClone(family);
  input.selections[1].choice = "chewing";
  for (const days of [14, 28] as const) {
    const combined = calculateHousehold({ ...input, days }, catalog);
    assert.ok(combined.ready);
    assert.deepEqual(combined.portions.map(p => p.mix + p.complement), [300, 550]);
    assert.equal(combined.portions[0].complement, 0);
    assert.ok(combined.portions[1].complement > 0);
    assert.equal(combined.totals.total, orderTotals(combined.lines, "", "").total);
    const reversed = calculateHousehold({ days, selections: input.selections.toReversed() }, catalog);
    assert.deepEqual(combined.totals, reversed.totals);
  }
  const eggs = bindings.find(binding => binding.row === 66)!;
  catalog.find(p => p.sku === eggs.sku)!.commerce.children[0].qty = 2;
  const blocked = calculateHousehold(family, catalog);
  assert.equal(blocked.ready, false);
  assert.ok(blocked.issues.length);
  assert.deepEqual(blocked.lines, []);
  assert.throws(() => mergePackage([], blocked));
});

test("household selections cannot repeat a pet, bypass review or supply prices and discount eligibility", () => {
  const [first, second] = family.selections;
  for (const invalid of [
    { ...family, firstPurchase: true }, { ...family, referred: true }, { ...family, discount: 100 },
    { ...family, selections: [first, first] }, { ...family, selections: [first] },
    ...[{ choice: "manual" }, { price: 1 }, { pet: { ...second.pet, allergyStatus: "yes" } },
      { pet: { ...second.pet, age: .5 } }].map(change => ({ ...family, selections: [first, { ...second, ...change }] })),
  ]) assert.equal(householdQuoteSchema.safeParse(invalid).success, false);
});

test("a household keeps the cheaper valid basket if sharing would lose a volume discount", () => {
  const catalog = products();
  const input = structuredClone(family);
  input.selections[0].pet.weight = 18;
  input.selections[1].pet.weight = 20;
  const pooled = calculateHousehold(input, catalog);
  assert.equal(pooled.totals.subtotal, 102000);
  assert.equal(pooled.packagingSavings, 1000);
  // Four boxes now cost 2,000 less in either basket. A pooled 100,000
  // qualifies for 3%, while separate units on the same order earn 5%.
  const eggs = bindings.find(binding => binding.row === 66)!;
  catalog.find(p => p.sku === eggs.sku)!.commerce.children[0].price = 500;
  const quote = calculateHousehold(input, catalog);
  assert.ok(quote.ready);
  assert.equal(quote.totals.subtotal, 101000);
  assert.equal(quote.totals.discount, 5050);
  assert.ok(quote.totals.total < orderTotals([{ price: 100000, quantity: 1 }], "", "").total);
  assert.equal(quote.packagingSavings, 0);
});
