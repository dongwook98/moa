import type { Page } from "@playwright/test";

import { createJournal, expect, test } from "./fixtures";

// SCREENS §5 모바일: 제목 → "세부 정보" 요약 줄 → 에디터, 메타 필드는 하단 시트에서 고친다.
test.use({ viewport: { width: 390, height: 844 } });

function summary(page: Page) {
  return page.getByRole("button", { name: /^세부 정보/ });
}

function sheet(page: Page) {
  return page.getByRole("dialog", { name: "세부 정보" });
}

/** 라디오는 화면에서 숨기고 라벨을 누르게 한다. */
async function pickLevel(page: Page, name: string) {
  await sheet(page)
    .locator("label")
    .filter({ has: page.getByRole("radio", { name }) })
    .click();
}

test("요약 줄과 에디터가 첫 화면에 보이고, 시트에서 고친 값이 저장된다", async ({
  page,
  user,
}) => {
  void user;
  await page.goto("/journal/new");
  const editor = page.locator('[contenteditable="true"]');
  await expect(page.getByLabel("제목")).toBeInViewport({ ratio: 1 });
  await expect(summary(page)).toBeInViewport({ ratio: 1 });
  await expect(summary(page)).toContainText(
    "미분류 · 시간 미입력 · 이해도 미입력",
  );
  await expect(editor).toBeInViewport();
  await expect(sheet(page)).toBeHidden();

  await page.getByLabel("제목").fill("모바일 기록");
  await summary(page).click();
  await sheet(page).getByRole("button", { name: "1시간 30분" }).click();
  await pickLevel(page, "4 이해했어요");
  // Enter를 누르지 않은 태그도 시트를 닫으면 남는다.
  await sheet(page).getByRole("combobox", { name: "태그" }).fill("모바일");
  await sheet(page).getByRole("button", { name: "완료" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(summary(page)).toContainText("미분류 · 1시간 30분 · 이해했어요");

  await editor.click();
  await page.keyboard.type("시트를 닫고 쓴 본문");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}/);
  const detail = page.getByRole("article");
  await expect(detail.getByText("1시간 30분")).toBeVisible();
  await expect(detail.getByText("처음 이해했어요(4)")).toBeVisible();
  await expect(detail.getByText("#모바일")).toBeVisible();
  await expect(detail.getByRole("region", { name: "본문" })).toContainText(
    "시트를 닫고 쓴 본문",
  );
});

test("시트는 포커스를 가두고, Esc로 닫으면 요약 줄로 포커스가 돌아온다", async ({
  page,
  user,
}) => {
  await createJournal(user, { tagNames: ["React"] });
  await page.goto("/journal/new");
  await summary(page).focus();
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toBeVisible();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    // 날짜 입력 안쪽의 달력 버튼은 :focus로 잡히지 않아 activeElement로 본다.
    await expect
      .poll(() =>
        sheet(page).evaluate((el) => el.contains(document.activeElement)),
      )
      .toBe(true);
  }

  // 추천 목록의 Esc는 목록만 닫는다.
  await sheet(page).getByRole("combobox", { name: "태그" }).fill("rea");
  await expect(page.getByRole("option", { name: "#React" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option", { name: "#React" })).toBeHidden();
  await expect(sheet(page)).toBeVisible();

  // 새 분야 다이얼로그의 Esc도 다이얼로그만 닫는다.
  await sheet(page)
    .getByRole("combobox", { name: "분야" })
    .selectOption({ label: "+ 새 분야 만들기" });
  const categoryDialog = page.getByRole("dialog", { name: "분야 추가" });
  await expect(categoryDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(categoryDialog).toBeHidden();
  await expect(sheet(page)).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeHidden();
  await expect(summary(page)).toBeFocused();
});

test("시트 안 필드에 오류가 있으면 시트를 열고 요약 줄에도 표시한다", async ({
  page,
  user,
}) => {
  void user;
  await page.goto("/journal/new");
  await summary(page).click();
  await sheet(page).getByLabel("시간", { exact: true }).fill("한");
  await sheet(page).getByRole("button", { name: "완료" }).click();
  await expect(summary(page)).toContainText("시간 확인 필요");

  await page.getByRole("button", { name: "저장" }).click();
  await expect(sheet(page).getByText("숫자로 입력해 주세요.")).toBeVisible();
  await expect(sheet(page).getByLabel("시간", { exact: true })).toBeFocused();
  await expect(sheet(page).getByLabel("시간", { exact: true })).toHaveValue(
    "한",
  );

  await page.keyboard.press("Escape");
  await expect(summary(page)).toBeFocused();
  await expect(summary(page)).toContainText("확인할 항목이 있어요");
});

test("시트에서만 고쳐도 이탈을 확인하고, 충돌 뒤에도 고친 값이 남는다", async ({
  page,
  user,
}) => {
  const journal = await createJournal(user, { title: "충돌 기록" });
  await page.goto(`/journal/${journal.id}/edit`);
  await summary(page).click();
  await sheet(page).getByRole("button", { name: "2시간" }).click();
  await sheet(page).getByRole("button", { name: "완료" }).click();

  await page.getByRole("link", { name: "기록", exact: true }).click();
  const leave = page.getByRole("alertdialog", {
    name: "저장하지 않고 나갈까요?",
  });
  await leave.getByRole("button", { name: "계속 쓰기" }).click();
  await expect(leave).toBeHidden();

  const res = await user.api.patch(`/api/journals/${journal.id}`, {
    data: { title: "먼저 수정", expectedUpdatedAt: journal.updatedAt },
  });
  expect(res.status(), "다른 곳에서 수정").toBe(200);
  await page.getByRole("button", { name: "저장" }).click();
  const conflict = page.getByRole("alertdialog", {
    name: "다른 곳에서 먼저 수정됐어요",
  });
  await expect(conflict).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(conflict).toBeHidden();
  await expect(summary(page)).toContainText("2시간");

  await page.getByRole("button", { name: "저장" }).click();
  await conflict.getByRole("button", { name: "최신 내용 불러오기" }).click();
  await expect(page.getByLabel("제목")).toHaveValue("먼저 수정");
  await expect(summary(page)).toContainText("30분");
});

test("화면을 돌려 패널로 바뀌었다 돌아와도 입력한 값이 남는다", async ({
  page,
  user,
}) => {
  void user;
  await page.goto("/journal/new");
  await summary(page).click();
  await sheet(page).getByRole("button", { name: "2시간" }).click();
  await sheet(page).getByRole("combobox", { name: "태그" }).fill("회전");
  await sheet(page).getByRole("button", { name: "완료" }).click();

  await page.setViewportSize({ width: 844, height: 390 });
  const panel = page.getByRole("complementary", { name: "세부 정보" });
  await expect(
    panel.getByRole("button", { name: "회전 태그 빼기" }),
  ).toBeVisible();
  await expect(panel.getByLabel("시간", { exact: true })).toHaveValue("2");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(summary(page)).toContainText("2시간");
  await summary(page).click();
  await expect(
    sheet(page).getByRole("button", { name: "회전 태그 빼기" }),
  ).toBeVisible();
});
