import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";

const rotasPublicas = ["/login", "/api/auth"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublic = pathname === "/sw.js" || pathname === "/offline.html" || pathname === "/manifest.webmanifest" || pathname === "/api/version" || rotasPublicas.some(
    (r) => pathname === r || pathname.startsWith(`${r}/`),
  );

  const sessionCookie = getSessionCookie(request);

  // Página pública acessível
  if (isPublic) {
    // Se já logado e for /login, redireciona para /
    if (pathname.startsWith("/login") && sessionCookie) {
      const response = NextResponse.redirect(new URL("/", request.url));
      response.headers.set("Cache-Control", "private, no-store, max-age=0");
      return response;
    }
    return NextResponse.next();
  }

  // Rota protegida sem sessão → login
  if (!sessionCookie) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname);
    const response = NextResponse.redirect(url);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
