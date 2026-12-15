import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * 세션 쿠키가 없으면 로그인 화면으로 보낸다(빠른 1차 확인).
 * 쿠키 위조·만료는 (app)/layout.tsx의 서버 세션 확인과 API의 withAuth가 막는다.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/journal/:path*",
    "/calendar/:path*",
    "/review/:path*",
    "/analytics/:path*",
    "/settings/:path*",
  ],
};
