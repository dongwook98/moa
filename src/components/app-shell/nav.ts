/** 앱 셸 내비게이션 규칙(DESIGN §8, D32). */

export type NavKey =
  "dashboard" | "journal" | "calendar" | "review" | "analytics" | "settings";

export type TabKey = "dashboard" | "journal" | "new" | "review" | "analytics";

const NEW_JOURNAL_PATH = "/journal/new";

function isUnder(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * 현재 경로에서 강조할 메뉴. 사이드바는 메뉴 6개, 탭 바는 5칸을 기준으로 한다.
 * 탭 바에는 캘린더·설정이 없어 각각 기록·홈 탭으로 본다.
 */
export function activeNavKey(
  pathname: string,
  variant: "sidebar",
): NavKey | null;
export function activeNavKey(
  pathname: string,
  variant: "tabbar",
): TabKey | null;
export function activeNavKey(
  pathname: string,
  variant: "sidebar" | "tabbar",
): NavKey | TabKey | null {
  if (pathname === NEW_JOURNAL_PATH) return variant === "tabbar" ? "new" : null;

  const key = (
    [
      "dashboard",
      "journal",
      "calendar",
      "review",
      "analytics",
      "settings",
    ] as const
  ).find((k) => isUnder(pathname, `/${k}`));
  if (!key || variant === "sidebar") return key ?? null;

  if (key === "calendar") return "journal";
  if (key === "settings") return "dashboard";
  return key;
}
