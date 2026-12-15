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
