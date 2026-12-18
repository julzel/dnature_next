import { timingSafeEqual } from "node:crypto";
import { runJobs } from "@/features/orders/server/sync";

export async function POST(request: Request) {
  const secret = process.env.COMMERCE_JOB_SECRET;
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (
    !secret ||
    secret.length < 32 ||
    expected.length !== actual.length ||
    !timingSafeEqual(expected, actual)
  )
    return new Response(null, { status: 403 });
  const result = await runJobs();
  return Response.json(result, { status: result.failures ? 503 : 200 });
}
