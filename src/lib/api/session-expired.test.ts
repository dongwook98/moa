import { describe, expect, it, vi } from "vitest";

import { ApiClientError } from "./client";
import {
  createSessionExpiredHandler,
  loginRedirectHref,
  mutationErrorMessage,
  SESSION_EXPIRED_MESSAGE,
} from "./session-expired";

const expired = new ApiClientError(401, "UNAUTHENTICATED", "");

describe("loginRedirectHref", () => {
  it("지금 경로와 검색 조건을 next로 넘긴다", () => {
    expect(loginRedirectHref({ pathname: "/journal", search: "" })).toBe(
      "/login?next=%2Fjournal",
    );
    expect(
      loginRedirectHref({ pathname: "/journal", search: "?q=a&page=2" }),
    ).toBe("/login?next=%2Fjournal%3Fq%3Da%26page%3D2");
  });

  it.each(["/journal/new", "/journal/abc/edit", "/login"])(
    "%s에서는 이동하지 않는다",
    (pathname) => {
      expect(loginRedirectHref({ pathname, search: "" })).toBeNull();
    },
  );

  it("기록 상세에서는 이동한다", () => {
    expect(loginRedirectHref({ pathname: "/journal/abc", search: "" })).toBe(
      "/login?next=%2Fjournal%2Fabc",
    );
  });
});

describe("mutationErrorMessage", () => {
  it("401이면 로그인 만료 안내, 아니면 화면 문구", () => {
    expect(mutationErrorMessage(expired, "실패")).toBe(SESSION_EXPIRED_MESSAGE);
    expect(
      mutationErrorMessage(new ApiClientError(500, "INTERNAL", ""), "실패"),
    ).toBe("실패");
    expect(mutationErrorMessage(new Error(), "실패")).toBe("실패");
  });
});

describe("createSessionExpiredHandler", () => {
  function setup(pathname: string) {
    const calls: string[] = [];
    const clearCache = vi.fn(() => void calls.push("clear"));
    const navigate = vi.fn((href: string) => void calls.push(href));
    const handle = createSessionExpiredHandler({
      getLocation: () => ({ pathname, search: "" }),
      clearCache,
      navigate,
    });
    return { handle, calls };
  }

  it("캐시를 비운 뒤 이동하고, 401이 여러 번 와도 한 번만 한다", () => {
    const { handle, calls } = setup("/dashboard");
    handle(expired);
    handle(expired);
    expect(calls).toEqual(["clear", "/login?next=%2Fdashboard"]);
  });

  it("401이 아니거나 기록 작성 화면이면 아무것도 하지 않는다", () => {
    const list = setup("/journal");
    list.handle(new ApiClientError(500, "INTERNAL", ""));
    expect(list.calls).toEqual([]);

    const editor = setup("/journal/new");
    editor.handle(expired);
    expect(editor.calls).toEqual([]);
  });
});
