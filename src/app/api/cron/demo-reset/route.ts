import { isCronAuthorized } from "@/server/http/cron-auth";
import { ApiError, errorResponse } from "@/server/http/errors";
import { resetDemoAccount } from "@/server/services/demo-service";

/** GET /api/cron/demo-reset — 테스트 계정 일일 초기화(docs/API.md §11). 스케줄은 vercel.json */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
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
