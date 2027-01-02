/** API 오류 코드와 상태. docs/API.md §1 "오류 형식" */
export const ERROR_STATUS = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  DEMO_FORBIDDEN: 403,
  NOT_FOUND: 404,
  STALE_WRITE: 409,
  DUPLICATE_NAME: 409,
  UNSUPPORTED_MEDIA_TYPE: 415,
  VALIDATION_FAILED: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  BAD_REQUEST: "요청을 이해하지 못했어요.",
  UNAUTHENTICATED: "로그인이 필요해요.",
  DEMO_FORBIDDEN: "테스트 계정에서는 할 수 없어요.",
  NOT_FOUND: "찾을 수 없어요.",
  STALE_WRITE: "다른 곳에서 먼저 수정됐어요.",
  DUPLICATE_NAME: "같은 이름이 이미 있어요.",
  UNSUPPORTED_MEDIA_TYPE: "JSON 형식으로 보내 주세요.",
  VALIDATION_FAILED: "입력값을 확인해 주세요.",
  RATE_LIMITED: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
  INTERNAL: "문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
};

export class ApiError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string = DEFAULT_MESSAGE[code],
    readonly fields?: Record<string, string>,
    readonly headers?: HeadersInit,
    /** error 옆에 함께 보낼 값. 예: 409 STALE_WRITE의 current */
    readonly extra?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = ERROR_STATUS[code];
  }
}

export function errorResponse(error: ApiError): Response {
  return Response.json(
    {
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
      },
      ...error.extra,
    },
    { status: error.status, headers: error.headers },
  );
}

/** Better Auth의 429 응답을 API 공통 오류 형식(RATE_LIMITED + Retry-After)으로 바꾼다. 그 밖의 응답은 그대로. */
export function toRateLimitedFormat(response: Response): Response {
  if (response.status !== 429) return response;
  const retryAfter = response.headers.get("X-Retry-After") ?? "60";
  return errorResponse(
    new ApiError("RATE_LIMITED", undefined, undefined, {
      "Retry-After": retryAfter,
    }),
  );
}
