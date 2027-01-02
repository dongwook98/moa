import type { Page } from "@playwright/test";

import { addDays } from "@/lib/dates";
import type { JournalDetail } from "@/server/services/journal-view";

import { createJournal, expect, test, today, type Account } from "./fixtures";

/** 기록 작성·수정 폼의 저장·충돌·입력 동작(SCREENS §5, TECH_SPEC §6.2). */

function saveButton(page: Page) {
  return page.getByRole("button", { name: "저장", exact: true });
}

/** 새 기록을 저장하고 상세로 이동하면 그 기록을 API로 다시 읽는다. */
async function saveNew(page: Page, user: Account): Promise<JournalDetail> {
  await saveButton(page).click();
  await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}/);
  const id = new URL(page.url()).pathname.split("/").at(-1);
  const res = await user.api.get(`/api/journals/${id}`);
  expect(res.status()).toBe(200);
  return (await res.json()) as JournalDetail;
}

test("복습일을 직접 골라 저장하면 그 날짜로 일정이 생긴다", async ({
  page,
  user,
}) => {
  const reviewDate = addDays(today(), 5);
  await page.goto("/journal/new");
  await page.getByLabel("제목").fill("복습일 직접 고르기");

  const review = page.getByRole("group", { name: "복습" });
  // 이해도를 고르기 전 기본값은 3일 후다.
  await expect(review.getByRole("button", { name: "3일 후" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await review.getByRole("button", { name: "안 함" }).click();
  await expect(review.getByText("복습 일정 없이 저장해요")).toBeVisible();
  await review.getByRole("button", { name: "날짜 선택" }).click();
  await review.getByLabel("복습 날짜").fill(reviewDate);
  await expect(review.getByText("다시 볼게요")).toBeVisible();

  const journal = await saveNew(page, user);
  expect(journal.review?.nextReviewDate).toBe(reviewDate);
});

test("학습 시간은 칩과 직접 입력을 오가며 고치고, 숫자가 아니면 저장하지 않는다", async ({
  page,
  user,
}) => {
  await page.goto("/journal/new");
  const hours = page.getByLabel("시간", { exact: true });
  const minutes = page.getByLabel("분", { exact: true });
  const chip = page.getByRole("button", { name: "1시간 30분" });

  await chip.click();
  await expect(hours).toHaveValue("1");
  await expect(minutes).toHaveValue("30");
  await expect(chip).toHaveAttribute("aria-pressed", "true");

  await hours.fill("한");
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await saveButton(page).click();
  await expect(page.getByText("숫자로 입력해 주세요.")).toBeVisible();
  await expect(hours).toHaveValue("한");

  await hours.fill("2");
  const journal = await saveNew(page, user);
  expect(journal.durationMinutes).toBe(150);
});

test("입력하던 태그도 미저장 변경으로 보고 저장에 포함한다", async ({
  page,
  user,
}) => {
  await page.goto("/journal/new");
  await page.getByLabel("태그").click();
  await page.keyboard.type("React");

  // Enter를 누르지 않은 태그만 있어도 탭을 닫을 때 경고한다.
  const warning = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const dialog = await warning;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();

  const journal = await saveNew(page, user);
  expect(journal.tags.map((tag) => tag.name)).toEqual(["React"]);
});

test("태그가 10개면 더 넣지 않고 안내하며, 하나 빼면 넣을 수 있다", async ({
  page,
  user,
}) => {
  const tagNames = Array.from({ length: 10 }, (_, i) => `태그${i + 1}`);
  const journal = await createJournal(user, { tagNames });
  await page.goto(`/journal/${journal.id}/edit`);
  const input = page.getByLabel("태그", { exact: true });

  await input.fill("열한번째");
  await input.press("Enter");
  await expect(page.getByText("태그는 10개까지 달 수 있어요.")).toBeVisible();
  await expect(page.getByText("10/10")).toBeVisible();
  await expect(input).toHaveValue("열한번째");

  await page.getByRole("button", { name: "태그10 태그 빼기" }).click();
  await input.press("Enter");
  await expect(page.getByText("#열한번째")).toBeVisible();
  await expect(input).toHaveValue("");
  await saveButton(page).click();
  await expect(page.getByRole("status").getByText("저장됨")).toBeVisible();
});

test("저장에 실패하면 내용을 남기고 다시 시도로 저장한다", async ({
  page,
  user,
}) => {
  const journal = await createJournal(user, { title: "처음 제목" });
  await page.goto(`/journal/${journal.id}/edit`);
  await page.getByLabel("제목").fill("실패해도 남는 제목");

  const url = `**/api/journals/${journal.id}`;
  await page.route(url, (route) =>
    route.request().method() === "PATCH" ? route.abort() : route.fallback(),
  );
  await saveButton(page).click();
  await expect(
    page.getByText("저장하지 못했어요. 내용은 그대로 있어요"),
  ).toBeVisible();
  await expect(page.getByLabel("제목")).toHaveValue("실패해도 남는 제목");

  await page.unroute(url);
  await page.getByRole("button", { name: "다시 시도", exact: true }).click();
  await expect(page.getByRole("status").getByText("저장됨")).toBeVisible();
  await expect(page.getByText("저장하지 못했어요")).toBeHidden();
});

test("다른 곳에서 먼저 수정했으면 충돌을 알리고 최신 내용을 불러온다", async ({
  page,
  user,
}) => {
  const journal = await createJournal(user, { title: "처음 제목" });
  await page.goto(`/journal/${journal.id}/edit`);
  await page.getByLabel("제목").fill("내가 쓴 제목");

  const res = await user.api.patch(`/api/journals/${journal.id}`, {
    data: { title: "다른 곳 제목", expectedUpdatedAt: journal.updatedAt },
  });
  expect(res.status()).toBe(200);

  await saveButton(page).click();
  const dialog = page.getByRole("alertdialog", {
    name: "다른 곳에서 먼저 수정됐어요",
  });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "최신 내용 불러오기" }).click();
  await expect(page.getByLabel("제목")).toHaveValue("다른 곳 제목");
  await expect(dialog).toBeHidden();
});

test("저장하지 않고 다른 화면으로 가려 하면 확인하고, 저장한 뒤에는 묻지 않는다", async ({
  page,
  user,
}) => {
  const journal = await createJournal(user, { title: "처음 제목" });
  await page.goto(`/journal/${journal.id}/edit`);
  await page.getByLabel("제목").fill("고친 제목");
  const back = page.getByRole("link", { name: "기록", exact: true }).last();

  await back.click();
  const confirm = page.getByRole("alertdialog", {
    name: "저장하지 않고 나갈까요?",
  });
  await confirm.getByRole("button", { name: "계속 쓰기" }).click();
  await expect(page.getByLabel("제목")).toHaveValue("고친 제목");

  await saveButton(page).click();
  await expect(page.getByRole("status").getByText("저장됨")).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(new RegExp(`/journal/${journal.id}$`));
});
