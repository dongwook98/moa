import { createJournal, expect, test, today } from "./fixtures";

test("오늘 복습할 기록을 복습 완료하면 이력이 남고 이해도 변화가 보인다", async ({
  page,
  user,
}) => {
  const journal = await createJournal(user, {
    title: "이벤트 루프",
    understandingLevel: 2,
    review: { nextReviewDate: today() },
  });

  await page.goto("/review");
  const item = page.getByRole("article").filter({ hasText: "이벤트 루프" });
  await item.getByRole("button", { name: "복습하기" }).click();

  const sheet = page.getByRole("dialog");
  // 라디오는 화면에서 숨기고 라벨을 누르게 한다.
  await sheet
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: "4 이해했어요" }) })
    .click();
  await sheet.getByLabel(/메모/).fill("마이크로태스크가 먼저 비워진다");
  await sheet.getByRole("button", { name: "복습 끝내기" }).click();
  await sheet.getByRole("button", { name: "복습 완료" }).click();

  const done = sheet.getByRole("status");
  await expect(done.getByText("첫 복습을 마쳤어요!")).toBeVisible();
  await done.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByText("오늘은 복습할 기록이 없어요")).toBeVisible();

  await page.getByRole("link", { name: "완료" }).click();
  await expect(
    page.getByRole("article").filter({ hasText: "이벤트 루프" }),
  ).toBeVisible();

  await page.goto(`/journal/${journal.id}`);
  await expect(
    page.getByText("처음 헷갈려요(2) → 지금 이해했어요(4)"),
  ).toBeVisible();
  await expect(page.getByText("예약된 복습이 없어요")).toBeVisible();
});
