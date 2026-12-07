import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureBootstrapAdmin, ensureSeed } from "@/lib/seed";
import { verifyPassword } from "@/lib/password";
import { ROLE_COOKIE, USER_COOKIE } from "@/lib/session";
import { safeNextPath } from "@/lib/safe-next";
import { SIGN_IN_ROLES, type RoleKey } from "@/lib/rbac";

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};

export async function POST(req: Request) {
  let email = "";
  let password = "";
  let next = "/dashboard";

  try {
    const body = (await req.json()) as { email?: unknown; password?: unknown; next?: unknown };
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    password = typeof body.password === "string" ? body.password : "";
    next = safeNextPath(body.next);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid sign-in request." }, { status: 400 });
  }

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "Enter your email and password to continue." },
      { status: 400 },
    );
  }

  try {
    await ensureSeed();
    await ensureBootstrapAdmin();

    const user = await prisma.user.findFirst({ where: { email } });
    if (!user || !user.active) {
      return NextResponse.json(
        { ok: false, error: "That email or password is not correct. Check your details and try again." },
        { status: 401 },
      );
    }

    // Read the hash with raw SQL so this endpoint also works while a dev server
    // is still holding a Prisma Client generated before the column existed.
    const rows = await prisma.$queryRaw<{ passwordHash: string | null }[]>`
      SELECT "passwordHash" FROM "User" WHERE "id" = ${user.id} LIMIT 1
    `;
    if (!verifyPassword(password, rows[0]?.passwordHash ?? null)) {
      return NextResponse.json(
        { ok: false, error: "That email or password is not correct. Check your details and try again." },
        { status: 401 },
      );
    }

    // This deployment is scoped to IT leadership only. Other seeded identities
    // remain in the database as asset custodians but cannot sign in.
    if (!SIGN_IN_ROLES.includes(user.role as RoleKey)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "ITAMS is limited to Super Admin, Head of IT and IT Manager accounts. Sign in with a leadership account created in the backend.",
        },
        { status: 403 },
      );
    }

    const res = NextResponse.json({ ok: true, redirect: next, role: user.role });
    res.cookies.set(ROLE_COOKIE, user.role, COOKIE_OPTIONS);
    res.cookies.set(USER_COOKIE, user.id, COOKIE_OPTIONS);
    return res;
  } catch (err) {
    console.error("Sign-in failed", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          process.env.NODE_ENV !== "production" && err instanceof Error
            ? err.message
            : "Sign-in is temporarily unavailable. Please try again.",
      },
      { status: 500 },
    );
  }
}
