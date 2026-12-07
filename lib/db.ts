import { PrismaClient } from "@prisma/client";
import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Vercel (and other serverless hosts) mount the deployment read-only. For this
 * demo we copy the bundled, pre-seeded SQLite database into /tmp once per
 * instance so sign-in, navigation, and writes keep working without an external
 * database. Data resets when the serverless instance is recycled.
 */
function resolveVercelDatasourceUrl(): string | undefined {
  if (!process.env.VERCEL) return undefined;

  const target = "/tmp/itams.db";
  if (!existsSync(target)) {
    const source = join(process.cwd(), "prisma", "dev.db");
    try {
      copyFileSync(source, target);
    } catch (error) {
      console.error("Failed to prepare /tmp/itams.db for Vercel", error);
    }
  }
  return "file:/tmp/itams.db";
}

// Only override the datasource on Vercel. Locally we leave Prisma to resolve
// DATABASE_URL from .env relative to the schema, exactly as before.
const datasourceUrl = resolveVercelDatasourceUrl();
if (datasourceUrl) process.env.DATABASE_URL = datasourceUrl;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasourceUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
