import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { canSignIn, cronAuthorized } from "@/lib/readiness";

export async function proxy(request: NextRequest) {
  // Local development intentionally bypasses OAuth. Production can never take
  // this branch because NODE_ENV is set by the Next.js build/runtime.
  if (process.env.NODE_ENV === "development") {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  // Allow cron endpoints only with a configured secret
  if (pathname.startsWith("/api/cron")) {
    const authorization = request.headers.get("authorization");
    if (cronAuthorized(authorization, process.env.CRON_SECRET)) {
      return NextResponse.next();
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Allow auth API routes
  if (pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  // Check authentication for all other routes
  const token = await getToken({ req: request });

  if (!token || !canSignIn(token.email)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!login|_next/static|_next/image|favicon.ico).*)",
  ],
};
