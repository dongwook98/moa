import { addDays } from "@/lib/dates";
import { formatDuration } from "@/features/journal/format";
import type { Paginated } from "@/lib/pagination";
import type { JournalSummary } from "@/server/services/journal-view";

import { createJournal, expect, signUpAccount, test, today } from "./fixtures";

test("분석 화면의 학습 시간·일수·기록 수가 원본 기록과 일치한다", async ({
  page,
  user,
  playwright,
  baseURL,
}) => {
  const from = addDays(today(), -13);
  const to = addDays(from, 6);

  // 기간 안: 3일, 4개, 60 + 30 + 45분(시간 미입력 1개)
  await createJournal(user, { studyDate: from, durationMinutes: 60 });
  await createJournal(user, { studyDate: from, durationMinutes: 30 });
  await createJournal(user, {
    studyDate: addDays(from, 3),
    durationMinutes: null,
  });
  await createJournal(user, { studyDate: to, durationMinutes: 45 });
  // 기간 밖과 다른 사용자의 기록은 세지 않는다.
  await createJournal(user, {
    studyDate: addDays(from, -1),
    durationMinutes: 120,
  });
  await createJournal(user, { studyDate: addDays(to, 1), durationMinutes: 90 });
  const other = await signUpAccount(playwright, baseURL!, "다른 사람");
  await createJournal(other, { studyDate: from, durationMinutes: 200 });
  await other.api.dispose();

  // 원본: 같은 기간의 기록 목록
  const res = await user.api.get(`/api/journals?from=${from}&to=${to}`);
  expect(res.status()).toBe(200);
  const source = (await res.json()) as Paginated<JournalSummary>;
  const sourceMinutes = source.items.reduce(
    (sum, journal) => sum + (journal.durationMinutes ?? 0),
    0,
  );
  const sourceDays = new Set(source.items.map((journal) => journal.studyDate))
    .size;
  expect([source.total, sourceMinutes, sourceDays]).toEqual([4, 135, 3]);

  await page.goto(`/analytics?preset=custom&from=${from}&to=${to}`);
  const stat = (label: string) =>
    page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: label, exact: true }) });
  await expect(stat("학습 시간")).toContainText(formatDuration(sourceMinutes));
  await expect(stat("학습 일수")).toContainText(`${sourceDays}일`);
  await expect(stat("기록 수")).toContainText(`${source.total}개`);
});
