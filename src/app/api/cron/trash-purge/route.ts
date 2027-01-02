import { isCronAuthorized } from "@/server/http/cron";
import { ApiError, errorResponse } from "@/server/http/errors";
import { purgeExpiredTrash } from "@/server/services/trash-service";

/** GET /api/cron/trash-purge — 보관 30일이 지난 휴지통 기록 영구 삭제(docs/API.md §11). 스케줄은 vercel.json */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return errorResponse(new ApiError("UNAUTHENTICATED"));
  }
  try {
    return Response.json({ ok: true, purged: await purgeExpiredTrash() });
  } catch (error) {
    console.error(
      `[cron] trash-purge failed: ${error instanceof Error ? error.name : typeof error}`,
    );
    return errorResponse(new ApiError("INTERNAL"));
  }
}
