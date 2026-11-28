try {
  process.loadEnvFile(".env.local");
} catch {
  /* use deployment environment */
}
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  schema: "./lib/db/schema/index.ts",
  dialect: "sqlite",
  dbCredentials: {
    url: process.env.DATABASE_PATH || "./data/library.sqlite",
  },
});
