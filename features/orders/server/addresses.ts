import "server-only";
import type { Address } from "../model";
import { transaction } from "./sql";

export function addresses(owner: string) {
  return transaction(async (sql) => {
    const rows = await sql<{ id: string; label: string; destination: string; preferred: number }>(
      "SELECT * FROM dn_addresses WHERE owner=$1 ORDER BY preferred DESC,label,id",
      owner,
    );
    return rows.map(({ id, label, destination, preferred }): Address => ({
      ...JSON.parse(destination),
      id,
      label,
      preferred: !!preferred,
    }));
  });
}
