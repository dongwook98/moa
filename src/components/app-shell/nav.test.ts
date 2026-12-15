import { describe, expect, it } from "vitest";

import { activeNavKey } from "./nav";

describe("activeNavKey", () => {
  it("사이드바는 경로가 속한 메뉴를 고른다", () => {
    expect(activeNavKey("/dashboard", "sidebar")).toBe("dashboard");
    expect(activeNavKey("/journal", "sidebar")).toBe("journal");
    expect(activeNavKey("/journal/abc", "sidebar")).toBe("journal");
    expect(activeNavKey("/journal/abc/edit", "sidebar")).toBe("journal");
    expect(activeNavKey("/calendar", "sidebar")).toBe("calendar");
    expect(activeNavKey("/review", "sidebar")).toBe("review");
    expect(activeNavKey("/analytics", "sidebar")).toBe("analytics");
    expect(activeNavKey("/settings", "sidebar")).toBe("settings");
  });

  it("새 기록 작성 중에는 사이드바 메뉴를 고르지 않는다", () => {
    expect(activeNavKey("/journal/new", "sidebar")).toBeNull();
  });

  it("탭 바는 캘린더를 기록 탭으로, 새 기록을 + 탭으로 본다(DESIGN §8)", () => {
    expect(activeNavKey("/calendar", "tabbar")).toBe("journal");
    expect(activeNavKey("/journal/new", "tabbar")).toBe("new");
    expect(activeNavKey("/journal/abc", "tabbar")).toBe("journal");
    expect(activeNavKey("/dashboard", "tabbar")).toBe("dashboard");
  });

  it("탭 바에 없는 설정은 홈 탭으로 본다", () => {
    expect(activeNavKey("/settings", "tabbar")).toBe("dashboard");
  });

  it("이름만 비슷한 경로는 고르지 않는다", () => {
    expect(activeNavKey("/journals", "sidebar")).toBeNull();
    expect(activeNavKey("/reviewer", "tabbar")).toBeNull();
  });
});
