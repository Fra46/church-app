import { NextResponse } from "next/server";
import { getSessionCookieName } from "@/lib/auth";

export async function POST(request: Request) {
  const url = new URL("/login", request.url);
  const res = NextResponse.redirect(url);
  res.cookies.set(getSessionCookieName(), "", { path: "/", maxAge: 0 });
  return res;
}

export async function GET(request: Request) {
  return POST(request);
}