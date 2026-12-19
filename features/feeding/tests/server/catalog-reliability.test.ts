import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuote } from "@dnature/feeding-engine";
import { productSchema } from "@dnature/feeding-engine/avify";
import { createOnlineCatalogSnapshot } from "@dnature/feeding-engine/catalog";
import { joinProducts } from "@/features/catalog/lib/join-products";
import { productOptions } from "@/features/catalog/lib/product-offer";
import { buildProductDetail } from "@/features/product/lib/product-detail";
import { prepareOrder } from "@/features/checkout/server/prepare-order";
import { emptyCheckout } from "@/features/checkout/lib/checkout";
import { calculateQuote, quoteOptions, quotePet } from "../../server/quote";
import { calculateHousehold } from "../../server/household-quote";
import { packageFingerprint, mergePackage } from "../../lib/package-cart";
import fixture from "../fixtures/catalog-2026-12-18.json";

const products = fixture.products.map(p => ({...p,id:p.sku,slug:null,description:null,categories:[],
  type:p.children.length ? "variable" : "simple", children:p.children.map(c => ({...c,id:c.sku}))}));
const pet = { id:"test",name:"Ejemplo",species:"dog",breed:"Mestizo",age:3,weight:5,lifeStage:"adult",neutered:"yes",
  body:"ideal",activity:"normal",health:"healthy",allergyStatus:"no",goal:"wellness",behavior:"calm",brachycephaly:"no",meals:2 } as const;
const customer = { ...emptyCheckout, name:"Ana", phone:"88888888", fulfillment:"pickup" as const };
function catalog(includePriority: boolean) {
  const entries = products.filter(p => includePriority || ![50,75].includes(p.row)).map(p => ({
    sys:{id:p.sku,type:"Entry" as const,contentType:{sys:{type:"Link" as const,linkType:"ContentType" as const,id:"product"}}},
    fields:{avifySku:p.sku,productName:p.name,urlSlug:"producto-"+p.row},
  }));
  const online = joinProducts(products,entries,[]);
  const sales = createOnlineCatalogSnapshot(products.map(p => productSchema.parse(p)),entries.map(e=>e.fields.avifySku),fixture.asOf);
  return {online,sales};
}

test("published catalog and two priority additions reproduce the 80 combinations on both channels", async () => {
  const baseline = new Map<string, number>();
  const added: string[] = [];
  for (const expanded of [false,true]) {
    const {online,sales} = catalog(expanded);
    let ready = 0;
    for (const weight of [2.5,5,7,7.01,10,10.01,14,20,25,30]) for (const days of [14,28] as const) {
      const profile = {...pet,weight};
      const quote = calculateQuote({days,pets:[profile]},online,fixture.asOf);
      assert.equal(quote.assortment,"online");
      assert.equal(quote.inventoryAt, fixture.asOf);
      const staff = buildQuote({ pets:[quotePet(profile)],options:quoteOptions(days),catalog:sales,catalogState:"ready" });
      for (const pack of quote.pets[0].packages) {
        const key = [weight,days,pack.id].join("/");
        const expected = staff.pets[0].result!.packages.find(p => p.id === pack.id)!;
        assert.equal(pack.ready,expected.ready,key);
        assert.deepEqual(pack.lines.map(l=>[l.sku,l.quantity,l.price]),expected.lines.map(l=>[l.variant.sku,l.quantity,l.unitPrice]),key);
        if (!pack.ready) {
          assert.ok(pack.commercialIssues?.length,key);
          if (expanded && days === 14 && weight === 5 && pack.id === "functional")
            assert.ok(pack.commercialIssues.some(i=>i.code==="SNACK_BUDGET_EXCEEDED"));
          continue;
        }
        ready++;
        if (!expanded) baseline.set(key,pack.subtotal);
        else if (!baseline.has(key)) added.push(key);
        else assert.equal(pack.subtotal,baseline.get(key),key);
        const draft = await prepareOrder({items:mergePackage([],pack),customer},async()=>online);
        assert.ok(draft.ok,key);
        assert.equal(draft.order.totals.total,pack.total,key);
        assert.equal(draft.order.totals.discount,pack.discount);
      }
    }
    assert.equal(ready,expanded?59:50);
  }
  assert.deepEqual(added,["2.5/28/functional",...[5,7,7.01,10].flatMap(w=>[w+"/28/functional",w+"/28/premium"])]);
});

test("publication, identity and location availability remain independent", () => {
  const {online} = catalog(true);
  const powder = products.find(p=>p.row===75)!;
  assert.equal(catalog(false).online.some(p=>p.sku===powder.sku),false);
  const product = online.find(p=>p.sku===powder.sku)!;
  const detail = buildProductDetail(product,online);
  assert.equal(detail.options[0].price,3000);
  assert.equal(detail.options[0].name,"15g");
  assert.equal(detail.path,"/producto/producto-75");
  for (const change of [{status:"inactive"},{qty:null},{reserved:6},{onDemand:true},{salePrice:0},{price:null},{locationStockFound:false}])
    assert.ok(!productOptions({...product.commerce,...change}).some(o=>o.inStock));
  const renamed = productSchema.parse({...powder,name:"Cápsulas"});
  assert.equal(createOnlineCatalogSnapshot([renamed],[powder.sku],fixture.asOf).items.length,0);
  assert.throws(()=>createOnlineCatalogSnapshot([], [powder.sku,powder.sku],fixture.asOf));
  assert.throws(()=>createOnlineCatalogSnapshot([productSchema.parse(powder),productSchema.parse(powder)],[powder.sku],fixture.asOf));
});

test("household prices survive checkout and changes to any package require fresh approval", async () => {
  const {online} = catalog(false);
  const quote = calculateHousehold({days:14,selections:[{pet,choice:"base"},{pet:{...pet,id:"other",weight:10},choice:"base"}]},online);
  assert.ok(quote.ready,quote.issues.join());
  const draft = await prepareOrder({items:mergePackage([],quote),customer},async()=>online);
  assert.ok(draft.ok);
  assert.equal(draft.order.totals.total,quote.totals.total);
  assert.equal(packageFingerprint(quote),packageFingerprint({...quote,calculatedAt:"later"}));
  for (const change of [{price:1},{quantity:40},{sku:"replacement"},{presentation:"another size"}]) {
    const lines = quote.lines.map((line,i)=>i?line:{...line,...change});
    assert.notEqual(packageFingerprint(quote),packageFingerprint({...quote,lines}));
  }
});
