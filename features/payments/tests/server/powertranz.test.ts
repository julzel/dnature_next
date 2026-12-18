import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { encryptedToken, openToken, powertranz, checkFinancialResult } from "../../server/powertranz";
import type { Charge } from "../../server/provider";

const charge: Charge = {
  id: randomUUID(),
  reference: "DNA-TEST",
  operation: "sale",
  amount: 1234,
  scenario: "success",
};
const receipt = {
  TransactionIdentifier: charge.id,
  OrderIdentifier: charge.reference,
  TotalAmount: charge.amount,
  CurrencyCode: "188",
  Approved: true,
  IsoResponseCode: "00",
};
test("an authentication result, mismatched transaction, or missing financial evidence cannot approve a sale", () => {
  assert.equal(checkFinancialResult(charge, receipt), "paid");
  for (const mismatch of [
    { TransactionIdentifier: randomUUID() },
    { OrderIdentifier: "another" },
    { Approved: false },
    { TotalAmount: 1233 },
    { CurrencyCode: "840" },
    { IsoResponseCode: "3D0" },
  ]) {
    assert.equal(checkFinancialResult(charge, { ...receipt, ...mismatch }), "unknown");
  }
  assert.equal(checkFinancialResult(charge, receipt, true), "unknown");
  assert.equal(
    checkFinancialResult(charge, { ...receipt, OrderSummary: { TotalCaptureAmount: 1234 } }, true),
    "paid",
  );
  assert.equal(
    checkFinancialResult(charge, { ...receipt, OrderSummary: { TotalCreditAmount: 1234 } }, true),
    "refunded",
  );
  assert.equal(
    checkFinancialResult(charge, { ...receipt, OrderSummary: { TotalCreditAmount: 100 } }, true),
    "unknown",
  );
});
test("hosted payment sends merchant credentials on initiation only and posts a quoted SPI token", async () => {
  Object.assign(process.env, {
    POWERTRANZ_ID: "test-id",
    POWERTRANZ_PASSWORD: "test-password",
    POWERTRANZ_PAGE_SET: "page",
    POWERTRANZ_PAGE_NAME: "name",
  });
  const requests: Request[] = [];
  const provider = powertranz("sandbox", async (input, init) => {
    requests.push(new Request(input, init));
    return Response.json(
      requests.length === 1
        ? { IsoResponseCode: "SP4", SpiToken: "one time", RedirectData: "<form></form>" }
        : receipt,
    );
  });
  const session = await provider.initiatePayment(charge, "https://example.test/callback");
  assert.equal(requests[0].url, "https://staging.ptranz.com/Api/spi/Sale");
  assert.equal(requests[0].headers.get("PowerTranz-PowerTranzId"), "test-id");
  const request = await requests[0].json();
  assert.equal(request.ExtendedData.MerchantResponseUrl, "https://example.test/callback");
  assert.deepEqual(request.Source, {});
  assert.equal(request.ThreeDSecure, true);
  assert.equal(await provider.completePayment(charge, session.token), "paid");
  assert.equal(requests[1].url, "https://staging.ptranz.com/Api/spi/Payment");
  assert.equal(requests[1].headers.has("PowerTranz-PowerTranzPassword"), false);
  assert.equal(requests[1].headers.has("PowerTranz-PowerTranzId"), false);
  assert.equal(await requests[1].text(), '"one time"');
});
test("an encrypted token cannot be replayed for another attempt or modified", () => {
  process.env.POWERTRANZ_TOKEN_KEY = randomBytes(32).toString("base64");
  const token = encryptedToken("demo-only", charge.id);
  assert.equal(openToken(token, charge.id), "demo-only");
  assert.throws(() => openToken(token, randomUUID()));
  const bytes = Buffer.from(token, "base64");
  bytes[15] ^= 1;
  assert.throws(() => openToken(bytes.toString("base64"), charge.id));
});
