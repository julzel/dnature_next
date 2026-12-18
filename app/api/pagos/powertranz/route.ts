import { finishPayment } from "@/features/payments/server/lifecycle";
import { commerceConfig } from "@/features/orders/server/config";
import { z } from "zod";

export async function POST(request: Request) {
  const { mode } = commerceConfig();
  if (mode !== "sandbox" && mode !== "live") return new Response(null, { status: 404 });
  const query = new URL(request.url).searchParams;
  const id = query.get("attempt"),
    nonce = query.get("nonce");
  if (!id || !nonce || !z.uuid().safeParse(id).success || !/^\w{64}$/.test(nonce))
    return new Response(null, { status: 400 });
  try {
    const form = await request.formData();
    const raw = form.get("Response") ?? form.get("response");
    if (typeof raw !== "string" || raw.length > 65536) throw new Error();
    const result = JSON.parse(raw);
    if (result.TransactionIdentifier !== id) throw new Error();
    const verified =
      result.IsoResponseCode === "3D0" &&
      (result.RiskManagement?.ThreeDSecure?.AuthenticationStatus ??
        result.ThreeDSecure?.AuthenticationStatus ??
        result.AuthenticationStatus) === "Y";
    const order = await finishPayment(id, verified, nonce);
    // No browser-provided amount or approval flag is accepted as payment.
    return new Response(
      `<!doctype html><html lang="es"><meta charset="utf-8"><p>Verificación terminada. Consultá el estado del pedido.</p><script>parent.postMessage({order:${JSON.stringify(order)}},${JSON.stringify(new URL(process.env.BETTER_AUTH_URL!).origin)})</script></html>`,
      {
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "text/html; charset=utf-8",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; frame-ancestors 'self'",
        },
      },
    );
  } catch {
    return new Response("No pudimos verificar la operación. Consultá el estado del pedido.", { status: 400 });
  }
}
