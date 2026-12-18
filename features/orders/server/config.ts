import "server-only";

export type CommerceMode = "off" | "simulate" | "sandbox" | "live";
export function commerceConfig(env = process.env) {
  const mode = (env.COMMERCE_MODE || "off") as CommerceMode;
  if (!["off", "simulate", "sandbox", "live"].includes(mode)) throw new Error("Invalid COMMERCE_MODE");
  const hosted = !!(env.NETLIFY || env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME);
  const preview =
    env.CONTEXT === "deploy-preview" || env.CONTEXT === "branch-deploy" || env.VERCEL_ENV === "preview";
  const production = env.CONTEXT === "production" || env.VERCEL_ENV === "production";
  const local = !hosted && !production && (env.NODE_ENV !== "production" || env.ACCOUNT_TEST_DB === "1");
  const writes = env.AVIFY_WRITES === "sandbox";
  if (mode === "simulate" || mode === "sandbox") {
    if (
      production ||
      (env.ACCOUNT_DATABASE_URL && env.COMMERCE_ISOLATED !== "true") ||
      (!local && !(preview && env.COMMERCE_ISOLATED === "true"))
    ) {
      throw new Error("Test checkout requires an isolated preview or local development.");
    }
  }
  if (env.AVIFY_WRITES && env.AVIFY_WRITES !== "off" && !writes)
    throw new Error("Only sandbox Avify writes are supported.");
  if (
    writes &&
    (mode !== "sandbox" ||
      !env.AVIFY_SANDBOX_KEY ||
      env.AVIFY_SANDBOX_KEY === env.AVIFY_API_KEY ||
      !Number.isSafeInteger(Number(env.AVIFY_SANDBOX_LOCATION)) ||
      Number(env.AVIFY_SANDBOX_LOCATION) < 1)
  ) {
    throw new Error("Separate Avify sandbox credentials and location required.");
  }
  if (
    mode === "live" &&
    (env.COMMERCE_ISOLATED === "true" ||
      !production ||
      preview ||
      env.COMMERCE_PILOT_VERIFIED !== "true" ||
      !env.COMMERCE_STAFF_IDS?.trim() ||
      !env.ACCOUNT_DATABASE_URL ||
      env.ACCOUNT_TEST_DB ||
      !env.COMMERCE_JOB_SECRET ||
      env.COMMERCE_JOB_SECRET.length < 32)
  ) {
    throw new Error("Live payments require verified pricing, stock, staff and production storage.");
  }
  if (mode === "sandbox" || mode === "live") {
    if (
      env.POWERTRANZ_OPERATION &&
      env.POWERTRANZ_OPERATION !== "auth" &&
      !(env.POWERTRANZ_OPERATION === "sale" && mode === "sandbox")
    )
      throw new Error("Sale is restricted to sandbox testing.");
    for (const key of [
      "POWERTRANZ_ID",
      "POWERTRANZ_PASSWORD",
      "POWERTRANZ_PAGE_SET",
      "POWERTRANZ_PAGE_NAME",
      "POWERTRANZ_TOKEN_KEY",
      "BETTER_AUTH_URL",
    ]) {
      if (!env[key]?.trim()) throw new Error("Missing " + key);
    }
    const origin = new URL(env.BETTER_AUTH_URL!);
    if (
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash ||
      Buffer.from(env.POWERTRANZ_TOKEN_KEY!, "base64").length !== 32 ||
      !env.BETTER_AUTH_URL?.startsWith("https://")
    ) {
      throw new Error("Configure a 32-byte token encryption key and HTTPS callback origin.");
    }
  }
  return {
    mode,
    writes,
    enabled: mode !== "off",
    accepting: mode !== "off" && env.COMMERCE_PAUSED !== "true",
  };
}

export function staff(id?: string) {
  return (
    !!id &&
    !!process.env.COMMERCE_STAFF_IDS?.split(",")
      .map((value) => value.trim())
      .includes(id)
  );
}
