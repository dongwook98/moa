import { getCookies } from "better-auth/cookies";

import { auth } from ".";

/**
 * 세션 관련 쿠키를 만료시키는 Set-Cookie 값.
 * 계정 삭제처럼 Better Auth 엔드포인트 밖에서 세션을 끝낼 때 쓴다. 이름·속성은 Better Auth 설정을 따른다.
 */
export function expiredSessionCookies(): string[] {
  const { sessionToken, sessionData, dontRememberToken } = getCookies(
    auth.options,
  );
  return [sessionToken, sessionData, dontRememberToken].map(
    ({ name, attributes }) =>
      [
        `${name}=`,
        `Path=${attributes.path ?? "/"}`,
        "Max-Age=0",
        attributes.domain ? `Domain=${attributes.domain}` : null,
        attributes.httpOnly ? "HttpOnly" : null,
        attributes.secure ? "Secure" : null,
        attributes.sameSite ? `SameSite=${attributes.sameSite}` : null,
      ]
        .filter(Boolean)
        .join("; "),
  );
}
