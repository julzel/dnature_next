import "server-only";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { currentCustomer } from "@/features/account/server/session";
import { digest, type Buyer } from "./store";
import { commerceConfig, staff } from "./config";
import { CommerceError } from "./sql";

export async function identity(create = false): Promise<Buyer | null> {
  if (!commerceConfig().enabled) return null;
  const user = await currentCustomer();
  if (user) return { owner: user.id };
  const jar = await cookies();
  let secret = jar.get("dn_purchase")?.value;
  if (secret && !/^[0-9a-f]{64}$/.test(secret)) secret = undefined;
  if (create) {
    secret ??= randomBytes(32).toString("hex");
    jar.set("dn_purchase", secret, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.BETTER_AUTH_URL?.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return secret ? { guest: digest(secret) } : null;
}

export async function requireStaff() {
  const customer = await currentCustomer();
  if (!commerceConfig().enabled || !customer || !staff(customer.id))
    throw new CommerceError("Acceso restringido.");
  return customer.id;
}
