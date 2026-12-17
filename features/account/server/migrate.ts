import { loadEnvConfig } from "@next/env";
import { migrateAccounts } from "./database";

loadEnvConfig(process.cwd());
migrateAccounts().then(() => console.log("Mi DNAture account tables are ready.")).catch(() => {
  console.error("Account migration failed. Check the database connection, auth settings and schema permissions.");
  process.exitCode = 1;
});
