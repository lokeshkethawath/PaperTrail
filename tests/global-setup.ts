import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";

/** Start every test run from a brand-new test database (never your dev data). */
export default function setup() {
  for (const f of ["test.db", "test.db-journal"]) rmSync(join(process.cwd(), "prisma", f), { force: true });
  execSync("npx prisma db push --skip-generate", {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
  });
}
