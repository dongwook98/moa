import { ApiClientError } from "./client";

export const SESSION_EXPIRED_MESSAGE =
  "로그인이 만료됐어요. 다시 로그인해 주세요.";

export function isSessionExpired(error: unknown): boolean {
  return error instanceof ApiClientError && error.status === 401;
}

/** 변경 실패 문구. 401이면 로그인 만료 안내, 그 밖은 화면이 정한 문구. */
export function mutationErrorMessage(error: unknown, fallback: string): string {
  return isSessionExpired(error) ? SESSION_EXPIRED_MESSAGE : fallback;
}

/** 쓰던 글이 있는 화면. 분야·태그 조회가 401이어도 떠나지 않고 저장할 때 안내한다(D83). */
const EDITOR_PATH = /^\/journal\/(new|[^/]+\/edit)\/?$/;

/** 조회 401에서 이동할 로그인 주소. 이동하지 않을 화면이면 null. */
export function loginRedirectHref({
  pathname,
  search,
}: {
  pathname: string;
  search: string;
}): string | null {
  if (EDITOR_PATH.test(pathname)) return null;
  // 이미 로그인 화면이면 next가 /login으로 겹치지 않게 그대로 둔다.
  if (pathname === "/login") return null;
  return `/login?next=${encodeURIComponent(`${pathname}${search}`)}`;
}

/**
 * 조회 오류 처리기. 401이면 캐시를 비우고 로그인 화면으로 보낸다.
 * 캐시를 비우면 남아 있는 화면이 다시 조회해 또 401을 받을 수 있어, 이동은 한 번만 한다.
 */
export function createSessionExpiredHandler({
  getLocation,
  clearCache,
  navigate,
}: {
  getLocation: () => { pathname: string; search: string };
  clearCache: () => void;
  navigate: (href: string) => void;
}) {
  let redirecting = false;
  return (error: unknown) => {
    if (redirecting || !isSessionExpired(error)) return;
    const href = loginRedirectHref(getLocation());
    if (href === null) return;
    redirecting = true;
    clearCache();
    navigate(href);
  };
}
