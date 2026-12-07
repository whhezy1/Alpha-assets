import { NextResponse } from "next/server";
import { buildOpenApiSpec } from "@/lib/api-catalogue";

export const dynamic = "force-dynamic";

/** Machine-readable OpenAPI 3.1 spec, generated from lib/api-catalogue.ts. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  return NextResponse.json(buildOpenApiSpec(url.origin), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
