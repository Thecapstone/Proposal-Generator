import { NextResponse, type NextRequest } from "next/server";

/**
 * One shared password over every page and API route. A stopgap until there is proper sign-in:
 * it cannot tell people apart, and changing APP_PASSWORD (then redeploying) locks everyone out at once.
 */
export function middleware(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    // Open on your own machine, but never publicly by accident.
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("APP_PASSWORD is not set, so the dashboard is locked.", { status: 503 });
  }
  if (suppliedPassword(request) !== password) {
    return new NextResponse("Password required.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Koya proposals", charset="UTF-8"' },
    });
  }
  // The browser sends the password by itself, so refuse changes requested by another website.
  const origin = request.headers.get("origin");
  if (!["GET", "HEAD"].includes(request.method) && origin && URL.parse(origin)?.host !== request.headers.get("host")) {
    return new NextResponse("Request blocked.", { status: 403 });
  }
  return NextResponse.next();
}

/** Reads the password from a Basic sign-in header. The username is ignored. */
function suppliedPassword(request: NextRequest) {
  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme?.toLowerCase() !== "basic" || !encoded) return null;
  try {
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)));
    return decoded.slice(decoded.indexOf(":") + 1);
  } catch {
    return null;
  }
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
