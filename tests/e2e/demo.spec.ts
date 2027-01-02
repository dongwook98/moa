import type { Page } from "@playwright/test";

import { buildDemoSeed } from "@/server/services/demo-seed";

import { createJournal, expect, test, today } from "./fixtures";

// 테스트 계정은 하나를 함께 쓴다. 처음 만들 때 겹치지 않게 이 파일은 차례로 돌린다.
test.describe.configure({ mode: "default" });

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };
const SCROLL_Y = 500;
/** 상단 바의 위 여백(py-3) */
const SAVE_BAR_PADDING = 12;

async function signInAsDemo(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "테스트 계정으로 체험" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

function demoBanner(page: Page) {
  return page
    .getByRole("status")
    .filter({ hasText: "테스트 계정으로 둘러보는 중이에요" });
}

/** 기록 폼을 열고, 본문 길이와 관계없이 스크롤되도록 폼을 늘린다. */
async function openForm(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('[contenteditable="true"]')).toBeVisible();
  await page.addStyleTag({ content: "form { min-height: 2500px; }" });
}

/** 스크롤한 상태에서 [저장]이 `offset` 바로 아래에 고정되고 다른 요소에 가려지지 않는다. */
async function expectSaveBarBelow(page: Page, offset: () => Promise<number>) {
  const save = page.getByRole("button", { name: "저장", exact: true });
  await expect(async () => {
    await page.evaluate((y) => window.scrollTo(0, y), SCROLL_Y);
    expect(await page.evaluate(() => window.scrollY)).toBe(SCROLL_Y);

    const box = await save.boundingBox();
    const gap = box!.y - (await offset()) - SAVE_BAR_PADDING;
    expect(Math.abs(gap)).toBeLessThan(2);
    const onTop = await save.evaluate((button) => {
      const rect = button.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      return button.contains(hit);
    });
    expect(onTop).toBe(true);
  }).toPass({ timeout: 10_000 });
}

test("테스트 계정으로 체험하면 바로 로그인되고 시드 데이터가 보인다", async ({
  page,
}) => {
  await signInAsDemo(page);
  await expect(
    page.getByText("테스트 계정으로 둘러보는 중이에요"),
  ).toBeVisible();

  // 기록 목록 첫 줄은 시드에서 가장 최근 학습일의 기록이다.
  const latest = buildDemoSeed(today()).journals.toSorted((a, b) =>
    b.studyDate.localeCompare(a.studyDate),
  )[0];
  await page.goto("/journal");
  await expect(page.getByText(latest.title).first()).toBeVisible();

  // 시드에는 오늘·지연 복습이 들어 있다.
  await page.goto("/review");
  await expect(
    page.getByRole("button", { name: "복습하기" }).first(),
  ).toBeVisible();
  await expect(page.getByText("오늘은 복습할 기록이 없어요")).toHaveCount(0);
});

test("테스트 계정으로 기록 폼을 스크롤하면 [저장]이 배너 바로 아래에 고정된다", async ({
  page,
}) => {
  await signInAsDemo(page);
  await page.goto("/journal");
  const latest = buildDemoSeed(today()).journals.toSorted((a, b) =>
    b.studyDate.localeCompare(a.studyDate),
  )[0];
  await page.getByText(latest.title).first().click();
  await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}$/);
  const detailPath = new URL(page.url()).pathname;

  const bannerBottom = async () => {
    const box = await demoBanner(page).boundingBox();
    expect(box!.y).toBe(0);
    return box!.height;
  };

  for (const path of ["/journal/new", `${detailPath}/edit`]) {
    await page.setViewportSize(DESKTOP);
    await openForm(page, path);
    await expectSaveBarBelow(page, bannerBottom);
    const desktopHeight = await bannerBottom();

    // 폭이 좁아져 배너가 두 줄로 높아져도 따라간다.
    await page.setViewportSize(MOBILE);
    await expectSaveBarBelow(page, bannerBottom);
    expect(await bannerBottom()).toBeGreaterThan(desktopHeight);
  }
});

test("일반 계정으로 기록 폼을 스크롤하면 [저장]이 화면 맨 위에 고정된다", async ({
  page,
  user,
}) => {
  const journal = await createJournal(user);

  for (const viewport of [DESKTOP, MOBILE]) {
    await page.setViewportSize(viewport);
    await openForm(page, `/journal/${journal.id}/edit`);
    await expect(demoBanner(page)).toHaveCount(0);
    await expectSaveBarBelow(page, async () => 0);
  }
});
