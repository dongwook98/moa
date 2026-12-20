import {
  POST as authPost,
  GET as authGet,
} from "@/app/api/auth/[...all]/route";

const ORIGIN = "http://localhost:3000";

/** setup.ts의 next/headers mock이 돌려줄 헤더 */
export const requestHeaders: { current: Headers } = { current: new Headers() };

let ipCounter = 0;
/** 테스트마다 다른 클라이언트 IP를 써서 rate limit 버킷을 나눈다. */
export function nextIp() {
  ipCounter += 1;
  return `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter % 250) + 1}`;
}

type CallOptions = { ip?: string; cookie?: string };

export async function authCall(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  { ip = "10.255.0.1", cookie }: CallOptions = {},
) {
  const headers = new Headers({ origin: ORIGIN, "x-forwarded-for": ip });
  if (body !== undefined) headers.set("content-type", "application/json");
  if (cookie) headers.set("cookie", cookie);
  const request = new Request(`${ORIGIN}/api/auth${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await (method === "GET"
    ? authGet(request)
    : authPost(request));
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
    cookie: sessionCookie(response),
  };
}

/** Set-Cookie에서 쿠키 헤더로 보낼 "이름=값" 목록을 만든다. */
function sessionCookie(response: Response) {
  return response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");
}

export async function signUp(
  input: { name?: string; email: string; password?: string } & Record<
    string,
    unknown
  >,
  ip = nextIp(),
) {
  return authCall(
    "POST",
    "/sign-up/email",
    { name: "모아", password: "password123", ...input },
    { ip },
  );
}

/** 로그인한 사용자. 세션 쿠키로 Route Handler를 호출한다. */
export type TestUser = { id: string; cookie: string };

let userCounter = 0;
export async function createTestUser(): Promise<TestUser> {
  userCounter += 1;
  const res = await signUp({ email: `user${userCounter}@example.com` });
  const user = res.body?.user as { id: string } | undefined;
  if (res.status !== 200 || !user) throw new Error("sign-up failed");
  return { id: user.id, cookie: res.cookie };
}

/**
 * 앱 Route Handler에 넘길 요청을 만든다. setup.ts의 next/headers mock이
 * 같은 헤더(세션 쿠키)를 돌려주도록 requestHeaders도 바꾼다.
 */
export function apiRequest(
  path: string,
  {
    method = "GET",
    user,
    body,
  }: { method?: string; user?: TestUser; body?: unknown } = {},
) {
  const headers = new Headers({ origin: ORIGIN });
  if (user) headers.set("cookie", user.cookie);
  if (body !== undefined) headers.set("content-type", "application/json");
  requestHeaders.current = headers;
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function routeContext<P>(params: P) {
  return { params: Promise.resolve(params) };
}

export async function readJson<T>(response: Response) {
  const text = await response.text();
  return {
    status: response.status,
    body: (text ? JSON.parse(text) : null) as T,
  };
}

/** API 오류 응답 본문(docs/API.md §1) */
export type ErrorBody = {
  error: { code: string; message: string; fields?: Record<string, string> };
};
