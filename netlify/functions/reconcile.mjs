// Preview deployments can run the same job manually from the Netlify dashboard.
export const config = { schedule: "*/5 * * * *" };
export default async function reconcile() {
  const { COMMERCE_MODE, COMMERCE_JOB_SECRET, BETTER_AUTH_URL } = process.env;
  if (!COMMERCE_MODE || COMMERCE_MODE === "off") return;
  if (!COMMERCE_JOB_SECRET || !BETTER_AUTH_URL?.startsWith("https://"))
    throw new Error("Missing reconciliation configuration");
  const response = await fetch(new URL("/api/commerce/reconcile", BETTER_AUTH_URL), {
    method: "POST",
    redirect: "error",
    headers: { authorization: "Bearer " + COMMERCE_JOB_SECRET },
  });
  if (!response.ok) throw new Error("Check the order reconciliation queue.");
}
