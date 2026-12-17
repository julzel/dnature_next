import "server-only";
import { headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";
import { withAccounts } from "./database";

export async function currentCustomer() {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;
  const session = await withAccounts(({ auth }) => auth.api.getSession({ headers: requestHeaders }));
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email, phone: session.user.phone ?? "", locality: session.user.locality ?? "" };
}
