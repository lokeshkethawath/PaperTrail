/**
 * Loads data/orders.json into the database.
 *
 *   npm run dev       -> seeds only if the database is empty (keeps your changes)
 *   npm run db:reset  -> wipes the database and loads the sample data again
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { appNow } from "../src/lib/config";
import { cleanOrders } from "../src/lib/import";

export async function seed(prisma: PrismaClient, file = join(__dirname, "..", "data", "orders.json")) {
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const { orders, warnings } = cleanOrders(raw);
  const at = appNow();

  await prisma.$transaction(async (tx) => {
    await tx.orderEvent.deleteMany();
    await tx.order.deleteMany();
    for (const o of orders) {
      await tx.order.create({
        data: {
          ...o,
          events: {
            create: {
              at,
              actor: "System (import)",
              action: "IMPORTED",
              fromStage: null,
              toStage: o.stage,
              detail: "Loaded from orders.json",
            },
          },
        },
      });
    }
  });
  return { count: orders.length, warnings };
}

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

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
