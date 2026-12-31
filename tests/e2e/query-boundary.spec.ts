import type { Page } from "@playwright/test";

import { addDays, addMonths } from "@/lib/dates";

import { createJournal, expect, test, today } from "./fixtures";

const LOAD_ERROR = "불러오지 못했어요";

/** 조건에 맞는 조회 응답을 붙잡아 두고, 돌려준 함수를 부르면 흘려보낸다. */
async function holdRequests(page: Page, match: (url: URL) => boolean) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(match, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

/** 조건에 맞는 조회를 500으로 실패시키고, 돌려준 함수를 부르면 정상으로 되돌린다. */
async function failRequests(page: Page, match: (url: URL) => boolean) {
  let failing = true;
  await page.route(match, (route) =>
    failing
      ? route.fulfill({
          status: 500,
          json: { error: { code: "INTERNAL", message: "" } },
        })
      : route.continue(),
  );
  return () => {
    failing = false;
  };
}

const api =
  (path: string, params: Record<string, string> = {}) =>
  (url: URL) =>
    url.pathname === path &&
    Object.entries(params).every(
      ([key, value]) => url.searchParams.get(key) === value,
    );

test("목록을 검색하는 동안 검색창 포커스와 입력값이 남고 결과만 스켈레톤이 된다", async ({
  page,
  user,
}) => {
  await createJournal(user, { title: "클로저 정리" });
  await createJournal(user, { title: "스코프 정리" });
  await page.goto("/journal");
  await expect(page.getByText("스코프 정리")).toBeVisible();

  const release = await holdRequests(
    page,
    api("/api/journals", { q: "클로저" }),
  );
  const search = page.getByRole("searchbox", { name: "제목·본문 검색" });
  await search.click();
  await search.pressSequentially("클로저");

  await expect(page.locator("main ul[aria-busy]:visible")).toBeVisible();
  await expect(page.getByText("스코프 정리")).toHaveCount(0);
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("클로저");

  release();
  await expect(page.getByRole("link", { name: /클로저 정리/ })).toBeVisible();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("클로저");
});

test("목록 조회가 500이면 결과 영역만 오류가 되고 다시 시도로 복구된다", async ({
  page,
  user,
}) => {
  await createJournal(user, { title: "클로저 정리" });
  await page.goto("/journal");
  await expect(page.getByText("클로저 정리")).toBeVisible();

  const recover = await failRequests(
    page,
    api("/api/journals", { sort: "updatedAt" }),
  );
  const sort = page.getByRole("combobox", { name: "정렬" });
  await sort.selectOption({ label: "최근 수정순" });
  await expect(page.getByText(LOAD_ERROR)).toBeVisible();
  await expect(sort).toHaveValue("updatedAt");

  recover();
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByText("클로저 정리")).toBeVisible();
  await expect(page.getByText(LOAD_ERROR)).toHaveCount(0);
});

test("복습 탭을 바꾸면 탭은 그대로 두고 목록만 스켈레톤이 된다", async ({
  page,
  user,
}) => {
  await createJournal(user, {
    title: "다음 주 복습",
    review: { nextReviewDate: addDays(today(), 7) },
  });
  await page.goto("/review");
  await expect(page.getByText("오늘은 복습할 기록이 없어요")).toBeVisible();

  const release = await holdRequests(
    page,
    api("/api/reviews", { tab: "upcoming" }),
  );
  const tab = page
    .getByRole("navigation", { name: "복습 탭" })
    .getByRole("link", { name: "예정" });
  await tab.click();
  await expect(page.locator("main ul[aria-busy]:visible")).toBeVisible();
  await expect(tab).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("오늘은 복습할 기록이 없어요")).toHaveCount(0);

  release();
  await expect(page.getByText("다음 주 복습")).toBeVisible();
  await page.goBack();
  await expect(page.getByText("오늘은 복습할 기록이 없어요")).toBeVisible();
});

test("분석 기간을 바꾸면 기간 선택은 그대로 두고 결과만 스켈레톤이 된다", async ({
  page,
  user,
}) => {
  await createJournal(user);
  await page.goto("/analytics");
  await expect(page.getByText("학습 시간").first()).toBeVisible();

  const release = await holdRequests(
    page,
    api("/api/analytics", { preset: "30d" }),
  );
  const option = page.getByRole("button", { name: "최근 30일" });
  await option.click();
  await expect(page.locator("main [aria-busy=true]:visible")).toBeVisible();
  await expect(option).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("학습 시간")).toHaveCount(0);

  release();
  await expect(page.getByText("학습 시간").first()).toBeVisible();
});

test("캘린더에서 달을 바꾸다 실패하면 월 이동은 남고 다시 시도로 복구된다", async ({
  page,
  user,
}) => {
  const month = addMonths(today().slice(0, 7), -1);
  await createJournal(user, { studyDate: `${month}-10`, durationMinutes: 45 });
  await page.goto("/calendar");
  await expect(page.getByRole("table")).toBeVisible();

  const recover = await failRequests(page, api("/api/calendar", { month }));
  await page.getByRole("link", { name: "이전 달" }).click();
  await expect(page.getByText(LOAD_ERROR)).toBeVisible();
  await expect(page.getByRole("link", { name: "다음 달" })).toBeVisible();

  recover();
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(
    page.getByRole("link", { name: /기록 1개, 45분/ }),
  ).toBeVisible();
});

test("서버가 채운 첫 화면은 같은 조회를 다시 보내지 않는다", async ({
  page,
  user,
}) => {
  const date = today();
  await createJournal(user, { title: "오늘 기록" });
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/^\/api\/(?!auth)/.test(url.pathname)) requests.push(url.pathname);
  });
  for (const path of [
    "/dashboard",
    "/review",
    "/analytics",
    `/calendar?month=${date.slice(0, 7)}&date=${date}`,
    "/settings",
    "/settings/trash",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
  }
  expect(requests).toEqual([]);
});

test("기록을 삭제하면 오류 화면 없이 목록으로 간다", async ({ page, user }) => {
  const journal = await createJournal(user, { title: "지울 기록" });
  await page.goto(`/journal/${journal.id}`);
  // 한 번이라도 뜨면 기록해 둔다(잠깐 보였다 사라지는 오류를 놓치지 않게).
  await page.evaluate((text) => {
    const state = window as unknown as { sawLoadError?: boolean };
    new MutationObserver(() => {
      if (document.body.innerText.includes(text)) state.sawLoadError = true;
    }).observe(document.body, { childList: true, subtree: true });
  }, LOAD_ERROR);

  await page.getByRole("button", { name: "더 보기" }).click();
  await page.getByRole("menuitem", { name: "삭제" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "삭제" })
    .click();
  await expect(page).toHaveURL(/\/journal$/);
  await expect(page.getByText("아직 모은 기록이 없어요")).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { sawLoadError?: boolean }).sawLoadError,
    ),
  ).toBeUndefined();
});
