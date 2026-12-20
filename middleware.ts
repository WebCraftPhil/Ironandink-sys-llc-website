import { NextResponse, type NextRequest } from "next/server";

const CANONICAL_HOST = "ironandinksystems.com";
const REDIRECT_HOSTS = new Set(["www.ironandinksystems.com"]);

export function middleware(request: NextRequest) {
  const url = request.nextUrl;
  const host = (request.headers.get("host") ?? url.hostname).split(":")[0].toLowerCase();

  if (REDIRECT_HOSTS.has(host)) {
    const target = new URL(url.pathname + url.search, `https://${CANONICAL_HOST}`);
    return NextResponse.redirect(target, 301);
  }

  const response = NextResponse.next();

  // Prevent non-canonical hosts (e.g. *.workers.dev) from being indexed if accessed directly.
  if (host !== CANONICAL_HOST && !host.startsWith("localhost") && host !== "127.0.0.1") {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};
