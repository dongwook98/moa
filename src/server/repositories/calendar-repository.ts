import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/** repository 규칙(CLAUDE.md "소유권"): userId를 필수 인자로 받고 쿼리 조건에 넣는다. */

const calendarJournalSelect = {
  studyDate: true,
  durationMinutes: true,
  category: { select: { color: true } },
} satisfies Prisma.JournalSelect;

export type CalendarJournalRow = Prisma.JournalGetPayload<{
  select: typeof calendarJournalSelect;
}>;

/**
 * 학습일이 [from, to](포함)인 내 기록. 날짜 오름차순, 같은 날은 목록과 같은
 * 생성 시각 내림차순(docs/API.md §4)이라 점 색 순서가 선택 날짜 목록과 맞는다.
 */
export function findCalendarJournals(userId: string, from: Date, to: Date) {
  return db.journal.findMany({
    where: { userId, deletedAt: null, studyDate: { gte: from, lte: to } },
    select: calendarJournalSelect,
    orderBy: [{ studyDate: "asc" }, { createdAt: "desc" }, { id: "desc" }],
  });
}
