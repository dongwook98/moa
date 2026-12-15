import type { z } from "zod";

import type { CurrentUser } from "@/lib/auth";
import { getCurrentUser } from "@/lib/auth/session";

import { ApiError, errorResponse } from "./errors";

type RouteContext<P> = { params: Promise<P> };

type Handler<P> = (
  request: Request,
  context: RouteContext<P>,
) => Promise<Response>;

type AuthedHandler<P> = (args: {
  request: Request;
  params: P;
  user: CurrentUser;
}) => Promise<Response>;

const BODY_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** 본문이 있는 변경 요청은 JSON만 받는다. 아니면 415. */
function assertJsonContentType(request: Request) {
  if (!BODY_METHODS.has(request.method)) return;
  const length = request.headers.get("content-length");
  const hasBody = request.body !== null && length !== "0";
  if (!hasBody) return;
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    throw new ApiError("UNSUPPORTED_MEDIA_TYPE");
  }
}

function toResponse(error: unknown): Response {
  if (error instanceof ApiError) return errorResponse(error);
  // 요청 본문·사용자 데이터는 로그에 남기지 않는다. 오류 이름만 기록한다.
  console.error(
    `[api] unhandled ${error instanceof Error ? error.name : typeof error}`,
  );
  return errorResponse(new ApiError("INTERNAL"));
}

/**
 * 로그인 사용자 전용 Route Handler.
 * 세션 확인(401) → Content-Type 확인(415) → handler → 오류를 API 형식으로 변환한다.
 * handler가 받는 user.id를 repository·service의 userId 인자로 넘긴다.
 */
export function withAuth<P = Record<string, never>>(
  handler: AuthedHandler<P>,
): Handler<P> {
  return async (request, context) => {
    try {
      const user = await getCurrentUser();
      if (!user) throw new ApiError("UNAUTHENTICATED");
      assertJsonContentType(request);
      return await handler({ request, params: await context.params, user });
    } catch (error) {
      return toResponse(error);
    }
  };
}

/** 쿼리 문자열을 Zod로 검증한다. 알 수 없는 값은 400(docs/API.md §1). */
export function parseQuery<S extends z.ZodType>(
  request: Request,
  schema: S,
): z.infer<S> {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const result = schema.safeParse(params);
  if (!result.success) throw new ApiError("BAD_REQUEST");
  return result.data;
}

/** 요청 본문을 JSON으로 읽고 Zod로 검증한다. 파싱 실패 400, 검증 실패 422. */
export async function parseJsonBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "JSON을 읽지 못했어요.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join(".") || "_";
      fields[key] ??= issue.message;
    }
    throw new ApiError("VALIDATION_FAILED", undefined, fields);
  }
  return result.data;
}
