import { defineConfig } from "drizzle-kit";

/** The paths start at the root of the repository, where the scripts run. */
export default defineConfig({
  dialect: "sqlite",
  schema: [
    "./apps/server/src/accounts/tables.ts",
    "./apps/server/src/contacts/tables.ts",
    "./apps/server/src/profiles/tables.ts",
  ],
  out: "./apps/server/src/migrations",
});
