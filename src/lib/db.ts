import { PrismaClient } from "@prisma/client";

// One client per process. In `next dev` modules are reloaded on every change,
// so keep the client on globalThis instead of opening a new connection each time.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
