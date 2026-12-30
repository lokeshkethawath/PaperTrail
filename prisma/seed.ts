/**
 * Loads data/orders.json into the database.
 *
 *   npm run dev       -> seeds only if the database is empty (keeps your changes)
 *   npm run db:reset  -> wipes the database and loads the sample data again
 */
import { PrismaClient } from "@prisma/client";
import { seed } from "../src/lib/seed";

async function main() {
  const prisma = new PrismaClient();
  try {
    const existing = await prisma.order.count();
    if (existing > 0 && !process.argv.includes("--force")) {
      console.log(`Database already has ${existing} orders; not re-seeding. Use "npm run db:reset" to start over.`);
      return;
    }
    const { count, warnings } = await seed(prisma);
    console.log(`Imported ${count} orders.`);
    if (warnings.length) {
      console.log("Data notes:");
      for (const w of warnings) console.log(`  - ${w}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
