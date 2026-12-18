import "server-only";
import { Pool } from "pg";
import { withAccounts } from "./database";

type Value = string | number | null;
export type Sql = <T = Record<string, string>>(query: string, ...values: Value[]) => Promise<T[]>;

// Keep network operations outside the transaction. All writes use RETURNING for CAS checks.
export async function transaction<T>(run: (sql: Sql) => Promise<T>) {
  return withAccounts(async ({ db }) => {
    if (db instanceof Pool) {
      const connection = await db.connect();
      try {
        await connection.query("BEGIN");
        const sql: Sql = async (query, ...values) => (await connection.query(query, values)).rows;
        const result = await run(sql);
        await connection.query("COMMIT");
        return result;
      } catch (error) {
        await connection.query("ROLLBACK");
        throw error;
      } finally {
        connection.release();
      }
    }
    db.exec("BEGIN IMMEDIATE");
    try {
      const sql: Sql = async <R>(query: string, ...values: Value[]) => {
        const params = Object.fromEntries(values.map((v, i) => ["$" + (i + 1), v]));
        return db.prepare(query).all(params) as R[];
      };
      const result = await run(sql);
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  });
}
