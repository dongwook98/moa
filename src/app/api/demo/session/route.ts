import { auth } from "@/lib/auth";
import { DEMO_SIGN_IN_PATH } from "@/lib/auth/demo-plugin";
import {
  ApiError,
  errorResponse,
  toRateLimitedFormat,
} from "@/server/http/errors";

/**
 * POST /api/demo/session — 테스트 계정 로그인(docs/API.md §3). 204 + 세션 쿠키.
 * Better Auth 플러그인 경로로 넘겨 세션 생성·쿠키 서명·IP rate limit·Origin 확인을 Better Auth가 하게 한다.
 */
export async function POST(request: Request) {
  const url = new URL(`/api/auth${DEMO_SIGN_IN_PATH}`, request.url);
  const response = await auth.handler(
    new Request(url, { method: "POST", headers: request.headers }),
  );
  if (response.status === 429) return toRateLimitedFormat(response);
  if (!response.ok) {
    console.error(`[demo] sign-in failed with status ${response.status}`);
    return errorResponse(new ApiError("INTERNAL"));
  }
  const headers = new Headers();
  for (const cookie of response.headers.getSetCookie()) {
    headers.append("Set-Cookie", cookie);
  }
  return new Response(null, { status: 204, headers });
}
