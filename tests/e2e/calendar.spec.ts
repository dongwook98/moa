import { addDays } from "@/lib/dates";

import { createJournal, expect, test, today } from "./fixtures";

test("캘린더에서 날짜를 고르면 그날 기록이 보이고, 눌러서 상세로 들어간다", async ({
  page,
  user,
}) => {
  const date = today();
  const journal = await createJournal(user, {
    title: "오늘 배운 클로저",
    studyDate: date,
    durationMinutes: 45,
  });
  await createJournal(user, {
    title: "오늘 배운 스코프",
    studyDate: date,
    durationMinutes: 30,
  });
  await createJournal(user, {
    title: "어제 배운 호이스팅",
    studyDate: addDays(date, -1),
  });

  await page.goto("/calendar");
  const day = page.getByRole("link", { name: /오늘.*기록 2개, 1시간 15분/ });
  await day.click();
  await expect(page).toHaveURL(new RegExp(`date=${date}`));

  const panel = page.getByRole("region", { name: /기록$/ });
  await expect(panel.getByText("오늘 배운 클로저")).toBeVisible();
  await expect(panel.getByText("오늘 배운 스코프")).toBeVisible();
  await expect(panel.getByText("어제 배운 호이스팅")).toHaveCount(0);

  await panel.getByRole("link", { name: /오늘 배운 클로저/ }).click();
  await expect(page).toHaveURL(new RegExp(`/journal/${journal.id}$`));
  await expect(
    page.getByRole("heading", { level: 1, name: "오늘 배운 클로저" }),
  ).toBeVisible();
});
