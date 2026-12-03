import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, verifySession } from "@/lib/jwt";

const PUBLIC = ["/login", "/register"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(COOKIE_NAME)?.value);
  const isPublic = PUBLIC.includes(pathname);

  if (!session && !isPublic) return NextResponse.redirect(new URL("/login", req.url));
  if (session && isPublic) return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

// Pages only — API routes check auth themselves and return 401 JSON
export const config = { matcher: ["/((?!api|_next|favicon.ico).*)"] };
