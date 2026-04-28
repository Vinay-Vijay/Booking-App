import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "irctc-clone-super-secret-key-2024"
);
const COOKIE_NAME = "irctc_token";

interface UserPayload {
  id: number;
  email: string;
  name: string;
}

const PUBLIC_PATHS = ["/", "/api/auth/signup", "/api/auth/login"];
const PROTECTED_PAGE_PATHS = ["/dashboard", "/results", "/seat-select", "/payment", "/my-bookings", "/profile"];
const PROTECTED_API_PATHS = ["/api/trains", "/api/bookings", "/api/auth/logout", "/api/auth/me"];


async function verifyToken(token: string): Promise<UserPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return {
      id: payload.id as number,
      email: payload.email as string,
      name: payload.name as string,
    };
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtectedPage = PROTECTED_PAGE_PATHS.some((p) => pathname.startsWith(p));
  const isProtectedApi = PROTECTED_API_PATHS.some((p) => pathname.startsWith(p));

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const user = token ? await verifyToken(token) : null;
  const isValid = user !== null;

  // Redirect logged-in users away from landing page
  if (pathname === "/" && isValid) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Protect pages — redirect to login
  if (isProtectedPage && !isValid) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Protect API routes — return 401
  if (isProtectedApi && !isValid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Attach user info to request headers for downstream API routes
  const response = NextResponse.next();
  if (isValid && user) {
    response.headers.set("x-user-id", String(user.id));
    response.headers.set("x-user-email", user.email);
    response.headers.set("x-user-name", user.name);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|public).*)",
  ],
};
