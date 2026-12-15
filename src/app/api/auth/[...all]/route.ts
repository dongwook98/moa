import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";
import { ApiError, errorResponse } from "@/server/http/errors";

const handlers = toNextJsHandler(auth);

/** Better Auth의 429 응답을 API 공통 오류 형식(RATE_LIMITED + Retry-After)으로 바꾼다. */
async function withRateLimitFormat(response: Response): Promise<Response> {
  if (response.status !== 429) return response;
  const retryAfter = response.headers.get("X-Retry-After") ?? "60";
  return errorResponse(
    new ApiError("RATE_LIMITED", undefined, undefined, {
      "Retry-After": retryAfter,
    }),
  );
}

export async function GET(request: Request) {
  return withRateLimitFormat(await handlers.GET(request));
}

export async function POST(request: Request) {
  return withRateLimitFormat(await handlers.POST(request));
}
