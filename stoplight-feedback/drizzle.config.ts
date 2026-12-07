import { defineConfig } from "drizzle-kit";

// Only used to GENERATE migration files (npm run db:generate). Migrations are applied by src/lib/db/bootstrap.ts.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
});
