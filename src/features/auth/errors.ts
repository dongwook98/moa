/** Better Auth 클라이언트 오류를 화면 문구로 바꾼다. */
export function authErrorMessage(
  error: { status: number; code?: string },
  fallback: string,
) {
  if (error.status === 429)
    return "시도가 너무 많아요. 잠시 후 다시 시도해 주세요.";
  if (
    error.code === "USER_ALREADY_EXISTS" ||
    error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
  )
    return "이미 가입한 이메일이에요. 로그인해 주세요.";
  if (error.code === "INVALID_TOKEN")
    return "링크가 만료됐어요. 재설정 메일을 다시 받아 주세요.";
  return fallback;
}

/** 로그인 후 돌아갈 경로. 같은 사이트의 경로만 허용한다(오픈 리다이렉트 방지). */
export function safeNextPath(
  next: string | null | undefined,
  fallback = "/dashboard",
) {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\")
  ) {
    return fallback;
  }
  return next;
}
