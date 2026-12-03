import { NextResponse } from "next/server";
import { ROLES } from "@/lib/rbac";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const role = url.searchParams.get("role") ?? "";
  const next = url.searchParams.get("next") ?? "/dashboard";
  const valid = ROLES.some((r) => r.key === role);

  const res = NextResponse.redirect(new URL(valid ? next : "/", url.origin));
  if (valid) {
    res.cookies.set("itams_role", role, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }
  return res;
}
