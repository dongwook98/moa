import { buildDemoSeed } from "@/server/services/demo-seed";

import { expect, test, today } from "./fixtures";

test("테스트 계정으로 체험하면 바로 로그인되고 시드 데이터가 보인다", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "테스트 계정으로 체험" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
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
