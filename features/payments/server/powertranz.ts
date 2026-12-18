import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { Charge, Decision, Provider } from "./provider";

type Result = {
  Approved?: boolean;
  IsoResponseCode?: string;
  TransactionIdentifier?: string;
  OrderIdentifier?: string;
  CurrencyCode?: string;
  TotalAmount?: number;
  SpiToken?: string;
  RedirectData?: string;
  OrderSummary?: {
    OrderIdentifier?: string;
    VoidDateTime?: string;
    TotalCaptureAmount?: number;
    TotalCreditAmount?: number;
    SettledAmount?: number;
  };
};

export function encryptedToken(token: string, attempt: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(process.env.POWERTRANZ_TOKEN_KEY!, "base64"), iv);
  cipher.setAAD(Buffer.from(attempt));
  return Buffer.concat([iv, cipher.update(token), cipher.final(), cipher.getAuthTag()]).toString("base64");
}
export function openToken(sealed: string, attempt: string) {
  const data = Buffer.from(sealed, "base64");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(process.env.POWERTRANZ_TOKEN_KEY!, "base64"),
    data.subarray(0, 12),
  );
  cipher.setAAD(Buffer.from(attempt));
  cipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([cipher.update(data.subarray(12, -16)), cipher.final()]).toString();
}

export function checkFinancialResult(charge: Charge, result: Result, lookup = false): Decision {
  const summary = result.OrderSummary;
  if (
    result.TransactionIdentifier !== charge.id ||
    result.CurrencyCode !== "188" ||
    result.TotalAmount !== charge.amount ||
    (result.OrderIdentifier ?? summary?.OrderIdentifier) !== charge.reference
  )
    return "unknown";
  if (summary?.VoidDateTime) return "voided";
  if (summary?.TotalCreditAmount === charge.amount) return "refunded";
  if (summary?.TotalCreditAmount) return "unknown";
  if (result.IsoResponseCode !== "00") {
    return ["05", "51", "54", "57", "61", "65"].includes(result.IsoResponseCode ?? "")
      ? "declined"
      : "unknown";
  }
  if (result.Approved === false || (!lookup && result.Approved !== true)) return "unknown";
  if (lookup) {
    if (summary?.TotalCaptureAmount === charge.amount || summary?.SettledAmount === charge.amount)
      return "paid";
    return "unknown";
  }
  return charge.operation === "auth" ? "authorized" : "paid";
}

export function powertranz(mode: "sandbox" | "live", send = fetch): Provider {
  const root = mode === "sandbox" ? "https://staging.ptranz.com/Api/" : "https://gateway.ptranz.com/Api/";
  async function request(path: string, body?: unknown): Promise<Result> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (path !== "spi/Payment") {
      headers["PowerTranz-PowerTranzId"] = process.env.POWERTRANZ_ID!;
      headers["PowerTranz-PowerTranzPassword"] = process.env.POWERTRANZ_PASSWORD!;
    }
    const response = await send(root + path, {
      method: body === undefined ? "GET" : "POST",
      headers,
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
      redirect: "error",
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error("Payment gateway unavailable");
    return response.json();
  }
  async function followup(
    action: "Capture" | "Refund" | "Void",
    charge: Charge,
    success: Decision,
  ): Promise<Decision> {
    const result = await request(action, {
      TransactionIdentifier: charge.id,
      ...(action !== "Void" ? { TotalAmount: charge.amount } : {}),
      ...(action === "Refund" ? { Refund: true } : {}),
    });
    if (result.Approved !== true || result.IsoResponseCode !== "00") return "unknown";
    // Some merchants return a new identifier for adjustments. Resolve those by
    // reading the original transaction, never by repeating the adjustment.
    if (
      result.TransactionIdentifier !== charge.id ||
      result.OrderIdentifier !== charge.reference ||
      result.CurrencyCode !== "188" ||
      result.TotalAmount !== charge.amount
    )
      return "unknown";
    return success;
  }
  return {
    async initiatePayment(charge, returnUrl) {
      const result = await request(charge.operation === "auth" ? "spi/Auth" : "spi/Sale", {
        TransactionIdentifier: charge.id,
        OrderIdentifier: charge.reference,
        TotalAmount: charge.amount,
        CurrencyCode: "188",
        ThreeDSecure: true,
        Source: {},
        ExtendedData: {
          MerchantResponseUrl: returnUrl,
          ThreeDSecure: { ChallengeWindowSize: 5 },
          HostedPage: {
            PageSet: process.env.POWERTRANZ_PAGE_SET,
            PageName: process.env.POWERTRANZ_PAGE_NAME,
          },
        },
      });
      if (result.IsoResponseCode !== "SP4" || !result.SpiToken || !result.RedirectData)
        throw new Error("Hosted page unavailable");
      return { html: result.RedirectData, token: result.SpiToken };
    },
    async completePayment(charge, token) {
      return checkFinancialResult(charge, await request("spi/Payment", token));
    },
    async getTransaction(charge) {
      return checkFinancialResult(
        charge,
        await request("Transactions/" + encodeURIComponent(charge.id)),
        true,
      );
    },
    capture: (charge) => followup("Capture", charge, "paid"),
    void: (charge) => followup("Void", charge, "voided"),
    refund: (charge) => followup("Refund", charge, "refunded"),
  };
}
