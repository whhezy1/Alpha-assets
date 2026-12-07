import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * The app runs on Neon Postgres (see prisma/schema.prisma). DATABASE_URL is
 * the pooled connection used at runtime; DATABASE_URL_UNPOOLED is the direct
 * URL Prisma migrations connect through. Both are set in `.env` locally (via
 * `neon env pull`) and in the Vercel project environment in production, so
 * data — including backend-created users — persists across deploys and
 * serverless instance recycles.
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
