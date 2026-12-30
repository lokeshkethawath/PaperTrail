import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PrismaClient } from "@prisma/client";
import { appNow } from "./config";
import { cleanOrders } from "./import";

/** Wipes orders + history and loads the sample file. Used by the seed script and the tests. */
export async function seed(prisma: PrismaClient, file = join(process.cwd(), "data", "orders.json")) {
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
