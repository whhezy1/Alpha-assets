import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ship the pre-seeded SQLite demo database with the serverless functions so
  // lib/db.ts can copy it into /tmp on hosts with a read-only filesystem.
  outputFileTracingIncludes: {
    "/*": ["./prisma/dev.db"],
  },
};

export default nextConfig;
