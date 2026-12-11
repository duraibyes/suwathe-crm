import { NextResponse, type NextRequest } from "next/server";

// Quick check only: no session cookie → go to login. /p/<id> (template photo pages) is public. Every page and action
// still verifies the session against the database (see lib/auth.ts).
export function proxy(request: NextRequest) {
  if (!request.cookies.has("crm_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|api/public/|p/|_next/|manifest.webmanifest|icon|apple-icon|favicon|logo-mark).*)"],
};
