import { NextResponse } from "next/server";
import { ROLE_COOKIE, USER_COOKIE } from "@/lib/session";

/**
 * Role switching has been retired: ITAMS is scoped to IT Manager accounts.
 * Any old bookmarked role-switch link now simply clears the session.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const res = NextResponse.redirect(new URL("/", url.origin));
  res.cookies.delete(ROLE_COOKIE);
  res.cookies.delete(USER_COOKIE);
  return res;
}
