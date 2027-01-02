import type { Page } from "@playwright/test";

import { createJournal, expect, test } from "./fixtures";

/** BlockNote 본문 편집 영역 */
function editor(page: Page) {
  return page.locator('[contenteditable="true"]');
}

test("기록을 작성해 저장하면 상세에서 입력한 내용을 보여 준다", async ({
  page,
  user,
}) => {
  void user; // 로그인한 브라우저만 필요하다.
  await page.goto("/journal/new");

  await page.getByLabel("제목").fill("클로저 정리");
  await page.getByLabel("시간", { exact: true }).fill("1");
  await page.getByLabel("분", { exact: true }).fill("30");
  // 라디오는 화면에서 숨기고 라벨을 누르게 한다.
  await page
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: "4 이해했어요" }) })
    .click();
  await page.getByLabel("태그").fill("JavaScript");
  await page.getByLabel("태그").press("Enter");
  await page.getByRole("button", { name: "안 함" }).click();
  await editor(page).click();
  await page.keyboard.type("함수가 선언될 때의 스코프를 기억한다");

  await page.getByRole("button", { name: "저장" }).click();

  await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}\?first=1$/);
  const detail = page.getByRole("article");
  await expect(detail.getByText("첫 기록을 모았어요!")).toBeVisible();
  await expect(
    detail.getByRole("heading", { level: 1, name: "클로저 정리" }),
  ).toBeVisible();
  await expect(detail.getByText("1시간 30분")).toBeVisible();
  await expect(detail.getByText("#JavaScript")).toBeVisible();
  await expect(detail.getByText("처음 이해했어요(4)")).toBeVisible();
  await expect(detail.getByText("예약된 복습이 없어요")).toBeVisible();
  await expect(detail.getByRole("region", { name: "본문" })).toContainText(
    "함수가 선언될 때의 스코프를 기억한다",
  );
});

test("수정해 저장하면 새로고침해도 바뀐 내용이 남아 있다", async ({
  page,
  user,
}) => {
  const journal = await createJournal(user, {
    title: "처음 제목",
    content: {
      type: "doc",
      version: 1,
      blocks: [
        {
          id: "b1",
          type: "paragraph",
          props: {},
          content: [{ type: "text", text: "처음 본문", styles: {} }],
          children: [],
        },
      ],
    },
  });

  await page.goto(`/journal/${journal.id}/edit`);
  await page.getByLabel("제목").fill("바꾼 제목");
  await editor(page).getByText("처음 본문").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" 덧붙임");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByRole("status").getByText("저장됨")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("제목")).toHaveValue("바꾼 제목");
  await expect(editor(page)).toContainText("처음 본문 덧붙임");

  await page.goto(`/journal/${journal.id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "바꾼 제목" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "본문" })).toContainText(
    "처음 본문 덧붙임",
  );
});

test("로그인이 만료되면 저장해도 화면에 남아 안내하고, 다시 로그인하면 이어서 저장한다", async ({
  page,
  context,
  user,
}) => {
  const journal = await createJournal(user, { title: "처음 제목" });
  await page.goto(`/journal/${journal.id}/edit`);
  await page.getByLabel("제목").fill("만료 뒤에도 남는 제목");

  const cookies = await context.cookies();
  await context.clearCookies();
  await page.getByRole("button", { name: "저장", exact: true }).click();

  const alert = page
    .getByRole("alert")
    .filter({ hasText: "로그인이 만료됐어요. 다시 로그인해 주세요." });
  await expect(alert).toBeVisible();
  await expect(
    alert.getByRole("link", { name: /다시 로그인/ }),
  ).toHaveAttribute("target", "_blank");
  await expect(page).toHaveURL(new RegExp(`/journal/${journal.id}/edit$`));
  await expect(page.getByLabel("제목")).toHaveValue("만료 뒤에도 남는 제목");

  // 새 탭에서 다시 로그인한 것과 같은 상태
  await context.addCookies(cookies);
  await alert.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByRole("status").getByText("저장됨")).toBeVisible();
});

test("로그인이 만료된 뒤 목록을 다시 조회하면 로그인 화면으로 가고, 작성 화면은 그대로 둔다", async ({
  page,
  context,
  user,
}) => {
  await createJournal(user, { title: "목록 기록" });
  const cookies = await context.cookies();
  // 시간이 지난 뒤 탭으로 돌아온 상황. 화면은 그대로 두고 조회 API만 다시 부른다.
  await page.clock.install();
  const refocus = async () => {
    await page.clock.fastForward("02:00");
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
    );
  };

  await page.goto("/journal/new");
  await page.getByLabel("제목").fill("쓰던 글");
  let expired = 0;
  page.on("response", (res) => {
    if (res.status() === 401) expired += 1;
  });
  await context.clearCookies();
  // 앞선 조회가 끝나기 전이면 다시 조회하지 않으므로 될 때까지 되풀이한다.
  await expect(async () => {
    await refocus();
    await expect.poll(() => expired, { timeout: 1000 }).toBeGreaterThan(0);
  }).toPass();
  await expect(page).toHaveURL(/\/journal\/new$/);
  await expect(page.getByLabel("제목")).toHaveValue("쓰던 글");

  await context.addCookies(cookies);
  await page.getByLabel("제목").fill("");
  await page.goto("/journal");
  await expect(page.getByText("목록 기록")).toBeVisible();
  await context.clearCookies();
  await expect(async () => {
    await refocus();
    await expect(page).toHaveURL(/\/login\?next=%2Fjournal$/, {
      timeout: 2000,
    });
  }).toPass();
});
