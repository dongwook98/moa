import { timingSafeEqual } from "node:crypto";

import { ApiError, errorResponse } from "@/server/http/errors";
import { resetDemoAccount } from "@/server/services/demo-service";

/** Vercel Cron이 보내는 Authorization 헤더와 비교한다. 비밀이 비어 있으면 항상 거부한다. */
function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** GET /api/cron/demo-reset — 테스트 계정 일일 초기화(docs/API.md §11). 스케줄은 vercel.json */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return errorResponse(new ApiError("UNAUTHENTICATED"));
  }
  try {
    await resetDemoAccount();
    return Response.json({ ok: true });
  } catch (error) {
    console.error(
      `[cron] demo-reset failed: ${error instanceof Error ? error.name : typeof error}`,
    );
    return errorResponse(new ApiError("INTERNAL"));
  }
}
