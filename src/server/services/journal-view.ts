import type { CategoryColor } from "@/lib/categories";
import { daysBetween, dbDateToISODate, type ISODate } from "@/lib/dates";
import type { EditorDocument } from "@/lib/validations/journal";
import type {
  JournalDetailRow,
  JournalSummaryRow,
} from "@/server/repositories/journal-repository";

export type { JournalDetailRow, JournalSummaryRow };

/** API 응답 타입. docs/API.md §2 */
export type CategoryRef = { id: string; name: string; color: CategoryColor };
export type TagRef = { id: string; name: string };

export type JournalSummary = {
  id: string;
  title: string;
  studyDate: ISODate;
  durationMinutes: number | null;
  category: CategoryRef | null;
  tags: TagRef[];
  understanding: { initial: number | null; current: number | null };
  review: { nextReviewDate: ISODate; overdueDays: number } | null;
  updatedAt: string;
};

/** GET /api/journals 항목. snippet은 q가 본문에서 일치할 때만 값이 있다(docs/API.md §4). */
export type JournalListItem = JournalSummary & { snippet: string | null };

export type ReviewSession = {
  id: string;
  reviewedAt: string;
  understandingLevel: number | null;
  memo: string | null;
  nextReviewDate: ISODate | null;
};

export type JournalDetail = JournalSummary & {
  content: EditorDocument;
  createdAt: string;
  reviewSessions: ReviewSession[];
};

/**
 * 현재 이해도 = 이해도를 남긴 가장 최근 복습의 값, 없으면 작성 당시 값(TECH_SPEC §3.3).
 * sessions는 최신순이다.
 */
export function currentUnderstanding(
  initial: number | null,
  sessions: { understandingLevel: number | null }[],
): number | null {
  return (
    sessions.find((session) => session.understandingLevel !== null)
      ?.understandingLevel ?? initial
  );
}

export function toJournalSummary(
  row: JournalSummaryRow,
  today: ISODate,
): JournalSummary {
  const nextReviewDate = row.reviewSchedule
    ? dbDateToISODate(row.reviewSchedule.nextReviewDate)
    : null;
  return {
    id: row.id,
    title: row.title,
    studyDate: dbDateToISODate(row.studyDate),
    durationMinutes: row.durationMinutes,
    category: row.category && {
      id: row.category.id,
      name: row.category.name,
      // DB CHECK 제약이 8개 토큰 키만 허용한다.
      color: row.category.color as CategoryColor,
    },
    tags: row.tags.map(({ tag }) => ({ id: tag.id, name: tag.name })),
    understanding: {
      initial: row.understandingLevel,
      current: currentUnderstanding(row.understandingLevel, row.reviewSessions),
    },
    review:
      nextReviewDate === null
        ? null
        : {
            nextReviewDate,
            overdueDays: Math.max(0, daysBetween(nextReviewDate, today)),
          },
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toJournalDetail(
  row: JournalDetailRow,
  today: ISODate,
): JournalDetail {
  return {
    ...toJournalSummary(row, today),
    // 저장 전에 editorDocumentSchema로 검증한 값이다.
    content: row.content as EditorDocument,
    createdAt: row.createdAt.toISOString(),
    reviewSessions: row.reviewSessions.map(toReviewSession),
  };
}

export function toReviewSession(row: {
  id: string;
  reviewedAt: Date;
  understandingLevel: number | null;
  memo: string | null;
  nextReviewDate: Date | null;
}): ReviewSession {
  return {
    id: row.id,
    reviewedAt: row.reviewedAt.toISOString(),
    understandingLevel: row.understandingLevel,
    memo: row.memo,
    nextReviewDate: row.nextReviewDate
      ? dbDateToISODate(row.nextReviewDate)
      : null,
  };
}
