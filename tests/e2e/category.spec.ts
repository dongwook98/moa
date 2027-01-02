import type { Page } from "@playwright/test";

import type { CategoryRef } from "@/server/services/journal-view";

import { createJournal, expect, test, type Account } from "./fixtures";

/** 색 선택 칸은 라디오를 숨기고 라벨을 누르게 한다. */
async function pickColor(page: Page, name: string) {
  await page
    .locator("label")
    .filter({ has: page.getByRole("radio", { name }) })
    .click();
}

async function addCategoryInSettings(page: Page, name: string, color?: string) {
  await page.getByRole("button", { name: "분야 추가" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("이름").fill(name);
  if (color) await pickColor(page, color);
  await dialog.getByRole("button", { name: "추가" }).click();
}

async function createCategoryViaApi(
  account: Account,
  name: string,
  color: string,
) {
  const res = await account.api.post("/api/categories", {
    data: { name, color },
  });
  expect(res.status(), "분야 만들기").toBe(201);
  return (await res.json()) as CategoryRef;
}

test("분야를 만들어 기록에 고르고, 분야를 지우면 기록이 미분류가 된다", async ({
  page,
  user,
}) => {
  await page.goto("/settings");
  const section = page.getByRole("region", { name: "분야 관리" });
  await addCategoryInSettings(page, "React", "스카이");
  await expect(section.getByText("React", { exact: true })).toBeVisible();
  await expect(section.getByText("기록 0개")).toBeVisible();

  await page.goto("/journal/new");
  await page.getByLabel("제목").fill("훅 정리");
  await page
    .getByRole("combobox", { name: "분야" })
    .selectOption({ label: "React" });
  await page.getByRole("button", { name: "안 함" }).click();
  await page.getByRole("button", { name: "저장" }).click();

  await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}/);
  const detail = page.getByRole("article");
  await expect(detail.getByText("React", { exact: true })).toBeVisible();
  const journalUrl = page.url();

  await page.goto("/settings");
  await expect(section.getByText("기록 1개")).toBeVisible();
  await section.getByRole("button", { name: "React 삭제" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(
    confirm.getByText("이 분야의 기록 1개는 미분류가 돼요."),
  ).toBeVisible();
  await confirm.getByRole("button", { name: "삭제" }).click();
  await expect(section.getByText("아직 만든 분야가 없어요.")).toBeVisible();

  await page.goto(journalUrl);
  await expect(page.getByRole("article").getByText("미분류")).toBeVisible();
  void user;
});

test("같은 이름의 분야를 또 만들면 오류를 보여 주고, 수정으로 이름을 바꿀 수 있다", async ({
  page,
  user,
}) => {
  void user;
  await page.goto("/settings");
  const section = page.getByRole("region", { name: "분야 관리" });
  await addCategoryInSettings(page, "React");
  await expect(section.getByText("React", { exact: true })).toBeVisible();

  await addCategoryInSettings(page, " react ");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("이미 있는 분야 이름이에요.")).toBeVisible();

  await dialog.getByLabel("이름").fill("Vue");
  await dialog.getByRole("button", { name: "추가" }).click();
  await expect(section.getByText("Vue", { exact: true })).toBeVisible();

  await section.getByRole("button", { name: "Vue 수정" }).click();
  await page.getByRole("dialog").getByLabel("이름").fill("Svelte");
  await page.getByRole("dialog").getByRole("button", { name: "저장" }).click();
  await expect(section.getByText("Svelte", { exact: true })).toBeVisible();
  await expect(section.getByText("Vue", { exact: true })).toHaveCount(0);
});

test("기록 폼에서 새 분야를 만들면 바로 선택되고 저장 값에 들어간다", async ({
  page,
  user,
}) => {
  void user;
  await page.goto("/journal/new");
  await page.getByLabel("제목").fill("상태 관리");
  await page
    .getByRole("combobox", { name: "분야" })
    .selectOption({ label: "+ 새 분야 만들기" });
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("이름").fill("Redux");
  await dialog.getByRole("button", { name: "추가" }).click();
  await expect(page.getByRole("combobox", { name: "분야" })).toHaveValue(
    /[0-9a-f-]{36}/,
  );
  await expect(
    page.getByLabel("분야", { exact: true }).locator("option:checked"),
  ).toHaveText("Redux");

  await page.getByRole("button", { name: "안 함" }).click();
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}/);
  await expect(
    page.getByRole("article").getByText("Redux", { exact: true }),
  ).toBeVisible();
});

test("분야 목록을 불러오는 중에 새 분야를 만들어도 선택된 채로 남는다", async ({
  page,
  user,
}) => {
  void user;
  // 첫 목록 응답(새 분야가 없는 목록)을 분야를 만든 뒤에 도착하게 한다.
  let release = () => {};
  const created = new Promise<void>((resolve) => (release = resolve));
  let first = true;
  await page.route("**/api/categories", async (route) => {
    if (route.request().method() !== "GET" || !first) return route.fallback();
    first = false;
    const response = await route.fetch();
    await created;
    // 조회가 취소됐으면 응답할 곳이 없다.
    await route.fulfill({ response }).catch(() => {});
  });

  await page.goto("/journal/new");
  const select = page.getByRole("combobox", { name: "분야" });
  await select.selectOption({ label: "+ 새 분야 만들기" });
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("이름").fill("Redux");
  await dialog.getByRole("button", { name: "추가" }).click();
  await expect(page.getByText("분야를 추가했어요.")).toBeVisible();
  release();
  await expect(select.locator("option:checked")).toHaveText("Redux");
});

test("태그 입력은 내 태그를 추천하고 목록에서 고를 수 있다", async ({
  page,
  user,
}) => {
  await createJournal(user, { title: "기존 기록", tagNames: ["React"] });
  await page.goto("/journal/new");
  const input = page.getByRole("combobox", { name: "태그" });
  await input.fill("rea");
  const option = page.getByRole("option", { name: "#React" });
  await expect(option).toBeVisible();
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(
    page.getByRole("button", { name: "React 태그 빼기" }),
  ).toBeVisible();
  await expect(input).toHaveValue("");
});

test("목록을 분야와 태그로 거를 수 있다", async ({ page, user }) => {
  const react = await createCategoryViaApi(user, "React", "sky");
  await createJournal(user, {
    title: "리액트 훅",
    categoryId: react.id,
    tagNames: ["hooks"],
  });
  await createJournal(user, { title: "분야 없는 기록", tagNames: ["etc"] });

  await page.goto("/journal");
  await expect(page.getByText("리액트 훅")).toBeVisible();
  await expect(page.getByText("분야 없는 기록")).toBeVisible();

  await page
    .getByRole("combobox", { name: "분야" })
    .selectOption({ label: "React" });
  await expect(page).toHaveURL(new RegExp(`categoryId=${react.id}`));
  await expect(page.getByText("리액트 훅")).toBeVisible();
  await expect(page.getByText("분야 없는 기록")).toHaveCount(0);

  await page
    .getByRole("combobox", { name: "분야" })
    .selectOption({ label: "미분류" });
  await expect(page).toHaveURL(/categoryId=none/);
  await expect(page.getByText("분야 없는 기록")).toBeVisible();
  await expect(page.getByText("리액트 훅")).toHaveCount(0);

  await page.getByRole("button", { name: /필터 초기화/ }).click();
  await page.getByRole("combobox", { name: "태그" }).fill("ho");
  await page.getByRole("option", { name: "#hooks" }).click();
  await expect(page).toHaveURL(/tagId=/);
  await expect(page.getByText("리액트 훅")).toBeVisible();
  await expect(page.getByText("분야 없는 기록")).toHaveCount(0);
  await expect(
    page.getByRole("list", { name: "적용된 필터" }).getByText("#hooks"),
  ).toBeVisible();
});
