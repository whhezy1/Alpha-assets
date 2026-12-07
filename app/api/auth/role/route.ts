import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeed } from "@/lib/seed";
import { ROLES } from "@/lib/rbac";
import { ROLE_COOKIE, USER_COOKIE } from "@/lib/session";

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const role = url.searchParams.get("role") ?? "";
  const next = url.searchParams.get("next") ?? "/dashboard";
  const valid = ROLES.some((r) => r.key === role);

  const res = NextResponse.redirect(new URL(valid ? next : "/", url.origin));
  if (valid) {
    await ensureSeed();
    const user = await prisma.user.findFirst({ where: { role } });
    res.cookies.set(ROLE_COOKIE, role, COOKIE_OPTIONS);
    if (user) res.cookies.set(USER_COOKIE, user.id, COOKIE_OPTIONS);
  }
  return res;
}
