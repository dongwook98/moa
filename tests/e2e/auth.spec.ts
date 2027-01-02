import { randomUUID } from "node:crypto";

import { expect, PASSWORD, test } from "./fixtures";

test("가입하면 대시보드로 가고, 로그아웃 상태에서 로그인하면 가려던 화면으로 돌아간다", async ({
  page,
  context,
}) => {
  const email = `e2e-${randomUUID()}@example.com`;

  await page.goto("/signup");
  await page.getByLabel("이름").fill("모아");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(PASSWORD);
  await page.getByRole("button", { name: "가입하기" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await context.clearCookies();
  await page.goto("/journal");
  await expect(page).toHaveURL(/\/login\?next=%2Fjournal$/);

  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill("wrong-password");
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(
    page.getByText("이메일 또는 비밀번호가 맞지 않아요."),
  ).toBeVisible();

  await page.getByLabel("비밀번호").fill(PASSWORD);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/journal$/);
});
