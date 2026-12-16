import { db } from "@/lib/db";
import { isoDateToDbDate, type ISODate } from "@/lib/dates";

import type { TestUser } from "./helpers";

/**
 * 여러 통합 테스트 파일이 쓰는 준비 데이터(docs/CONVENTIONS.md §3).
 * 검증 대상이 아닌 데이터라 Route Handler를 거치지 않고 db에 직접 넣는다.
 */

/** 본문이 빈 기록 하나. nextReviewDate를 주면 복습 일정도 함께 만든다. */
export function insertJournal(
  user: TestUser,
  {
    studyDate,
    title = "기록",
    durationMinutes = 30,
    categoryId = null,
    nextReviewDate = null,
    createdAt,
  }: {
    studyDate: ISODate;
    title?: string;
    durationMinutes?: number | null;
    categoryId?: string | null;
    nextReviewDate?: ISODate | null;
    createdAt?: Date;
  },
) {
  return db.journal.create({
    data: {
      userId: user.id,
      title,
      studyDate: isoDateToDbDate(studyDate),
      durationMinutes,
      categoryId,
      content: { type: "doc", version: 1, blocks: [] },
      createdAt,
      reviewSchedule: nextReviewDate
        ? {
            create: {
              userId: user.id,
              nextReviewDate: isoDateToDbDate(nextReviewDate),
            },
          }
        : undefined,
    },
  });
}
