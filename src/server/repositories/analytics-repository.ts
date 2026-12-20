import { db } from "@/lib/db";

/**
 * repository 규칙(CLAUDE.md "소유권"): 모든 함수는 userId를 필수 인자로 받고
 * 모든 쿼리 조건에 넣는다.
 */

/** 학습일 범위(양 끝 포함)의 기록을 (학습일, 분야)별로 묶어 시간 합계와 개수를 센다. */
export function groupJournalsByDateAndCategory(
  userId: string,
  from: Date,
  to: Date,
) {
  return db.journal.groupBy({
    by: ["studyDate", "categoryId"],
    where: { userId, deletedAt: null, studyDate: { gte: from, lte: to } },
    // SUM은 NULL을 건너뛴다: 시간 미입력 기록은 시간 합계에서만 빠진다.
    _sum: { durationMinutes: true },
    _count: { _all: true },
  });
}

export function findCategoriesByIds(userId: string, ids: string[]) {
  return db.category.findMany({
    where: { userId, id: { in: ids } },
    select: { id: true, name: true, color: true },
  });
}
