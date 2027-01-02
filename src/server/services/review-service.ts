import type { CategoryColor } from "@/lib/categories";
import {
  APP_TIMEZONE,
  dbDateToISODate,
  isoDateToDbDate,
  todayInTimeZone,
  type ISODate,
} from "@/lib/dates";
import { db, type DbClient } from "@/lib/db";
import { paginated, type Paginated } from "@/lib/pagination";
import type {
  ParsedReviewSessionInput,
  ReviewScheduleInput,
} from "@/lib/validations/review";
import { ApiError } from "@/server/http/errors";
import { assertUuidOr404 } from "@/server/http/ids";
import {
  countReviewSessions,
  deleteReviewSchedule as deleteScheduleRow,
  findDueJournals,
  findNextUpcomingDate,
  findSessionPage,
  findUpcomingJournalPage,
  insertReviewSession,
  journalBelongsTo,
  upsertReviewSchedule,
} from "@/server/repositories/review-repository";

import {
  toJournalSummary,
  toReviewSession,
  type JournalSummary,
  type ReviewSession,
} from "./journal-view";
import type { DoneReviewItem, TodayReviews } from "./review-view";

const today = () => todayInTimeZone(APP_TIMEZONE);

/** 지연 + 오늘 예정. 예정일 오름차순이라 지연이 먼저 온다. 대시보드도 같은 기준을 쓴다. */
export async function getDueReviews(
  userId: string,
  now: ISODate,
): Promise<Omit<TodayReviews, "nextUpcomingDate">> {
  const rows = await findDueJournals(userId, isoDateToDbDate(now));
  const items = rows.map((row) => toJournalSummary(row, now));
  const overdueCount = items.filter(
    (item) => (item.review?.overdueDays ?? 0) > 0,
  ).length;
  return { items, overdueCount, todayCount: items.length - overdueCount };
}

export async function listTodayReviews(userId: string): Promise<TodayReviews> {
  const now = today();
  const [due, nextUpcoming] = await Promise.all([
    getDueReviews(userId, now),
    findNextUpcomingDate(userId, isoDateToDbDate(now)),
  ]);
  return {
    ...due,
    nextUpcomingDate: nextUpcoming ? dbDateToISODate(nextUpcoming) : null,
  };
}

/** 내일 이후 예정. 주 단위 묶음은 클라이언트에서 한다. */
export async function listUpcomingReviews(
  userId: string,
  page: number,
): Promise<Paginated<JournalSummary>> {
  const now = today();
  const { rows, total } = await findUpcomingJournalPage(
    userId,
    isoDateToDbDate(now),
    page,
  );
  return paginated(
    rows.map((row) => toJournalSummary(row, now)),
    page,
    total,
  );
}

export async function listDoneReviews(
  userId: string,
  page: number,
): Promise<Paginated<DoneReviewItem>> {
  const { rows, total } = await findSessionPage(userId, page);
  return paginated(
    rows.map(({ journal, ...session }) => ({
      session: toReviewSession(session),
      journal: {
        id: journal.id,
        title: journal.title,
        category: journal.category && {
          id: journal.category.id,
          name: journal.category.name,
          // DB CHECK 제약이 8개 토큰 키만 허용한다.
          color: journal.category.color as CategoryColor,
        },
      },
    })),
    page,
    total,
  );
}

/** URL의 기록이 내 것인지 먼저 확인한다. 본문 값 검증보다 앞선다(D45). */
async function assertJournalOwned(
  userId: string,
  journalId: string,
  client: DbClient = db,
) {
  assertUuidOr404(journalId);
  if (!(await journalBelongsTo(userId, journalId, client))) {
    throw new ApiError("NOT_FOUND");
  }
}

/** 다음 복습일은 오늘(KST)부터 고를 수 있다. */
function assertNotPast(nextReviewDate: ISODate | null) {
  if (nextReviewDate !== null && nextReviewDate < today()) {
    throw new ApiError("VALIDATION_FAILED", undefined, {
      nextReviewDate: "오늘 이후 날짜를 골라 주세요.",
    });
  }
}

export async function setReviewSchedule(
  userId: string,
  journalId: string,
  input: ReviewScheduleInput,
): Promise<{ nextReviewDate: ISODate }> {
  await assertJournalOwned(userId, journalId);
  assertNotPast(input.nextReviewDate);
  await upsertReviewSchedule(
    userId,
    journalId,
    isoDateToDbDate(input.nextReviewDate),
  );
  return { nextReviewDate: input.nextReviewDate };
}

export async function deleteReviewSchedule(userId: string, journalId: string) {
  await assertJournalOwned(userId, journalId);
  await deleteScheduleRow(userId, journalId);
}

/**
 * 복습 완료. 한 트랜잭션에서 이력을 쌓고, 다음 날짜가 있으면 일정을 바꾸고 없으면 지운다
 * (TECH_SPEC §3.3, D17). 기존 이력은 고치지 않는다.
 */
export async function completeReview(
  userId: string,
  journalId: string,
  input: ParsedReviewSessionInput,
): Promise<{ session: ReviewSession; isFirstReview: boolean }> {
  assertUuidOr404(journalId);
  return db.$transaction(async (tx) => {
    await assertJournalOwned(userId, journalId, tx);
    assertNotPast(input.nextReviewDate);
    const isFirstReview = (await countReviewSessions(userId, tx)) === 0;
    const nextReviewDate =
      input.nextReviewDate === null
        ? null
        : isoDateToDbDate(input.nextReviewDate);
    const session = await insertReviewSession(
      userId,
      journalId,
      {
        reviewedAt: new Date(),
        understandingLevel: input.understandingLevel,
        memo: input.memo,
        nextReviewDate,
      },
      tx,
    );
    if (nextReviewDate === null) {
      await deleteScheduleRow(userId, journalId, tx);
    } else {
      await upsertReviewSchedule(userId, journalId, nextReviewDate, tx);
    }
    return { session: toReviewSession(session), isFirstReview };
  });
}
