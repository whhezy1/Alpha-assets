import { NextResponse } from "next/server";
import { ROLE_COOKIE, USER_COOKIE } from "@/lib/session";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const res = NextResponse.redirect(new URL("/", url.origin));
  res.cookies.delete(ROLE_COOKIE);
  res.cookies.delete(USER_COOKIE);
  return res;
}
