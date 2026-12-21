/** docs/API.md §1 오류 형식 */
type ErrorBody = {
  error?: { code?: string; message?: string; fields?: Record<string, string> };
};

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    /** 오류 본문 전체. 예: 409 STALE_WRITE의 current */
    readonly body: unknown = null,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

const NETWORK_MESSAGE = "연결이 불안정해요. 잠시 후 다시 시도해 주세요.";

/** 앱 Route Handler 호출. 실패하면 ApiClientError를 던진다. 204는 undefined. */
export async function apiFetch<T>(
  path: string,
  { body, ...init }: Omit<RequestInit, "body"> & { body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers:
        body === undefined
          ? init.headers
          : { "content-type": "application/json", ...init.headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiClientError(0, "NETWORK", NETWORK_MESSAGE);
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data as ErrorBody | null)?.error;
    throw new ApiClientError(
      response.status,
      error?.code ?? "INTERNAL",
      error?.message ?? "문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
      error?.fields,
      data,
    );
  }
  return data as T;
}
