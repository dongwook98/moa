import { z } from "zod";

import { APP_TIMEZONE, isoDateToDbDate, todayInTimeZone } from "@/lib/dates";
import { db } from "@/lib/db";
import { makeSnippet } from "@/lib/search-snippet";
import { paginated, type Paginated } from "@/lib/pagination";
import type {
  JournalInput,
  JournalListQuery,
  JournalPatch,
} from "@/lib/validations/journal";
import { ApiError } from "@/server/http/errors";
import {
  categoryBelongsTo,
  countJournals,
  findJournalDetail,
  findJournalPage,
  findJournalUpdatedAt,
  findOrCreateTagIds,
  insertJournal,
  insertReviewSchedule,
  replaceJournalTags,
  softDeleteJournal,
  updateJournalIfUnchanged,
  type JournalFields,
} from "@/server/repositories/journal-repository";

import {
  toJournalDetail,
  toJournalSummary,
  type JournalDetail,
  type JournalListItem,
} from "./journal-view";

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

const today = () => todayInTimeZone(APP_TIMEZONE);

/** UUID가 아닌 id는 DB에 묻기 전에 없는 기록으로 처리한다. */
export function assertJournalId(journalId: string) {
  if (!z.uuid().safeParse(journalId).success) throw new ApiError("NOT_FOUND");
}

/**
 * 본문의 분야 id가 내 분야가 아니면 입력 오류(422)로 다룬다.
 * 404는 URL이 가리키는 리소스에만 쓴다(docs/API.md §4).
 */
async function assertCategoryOwned(
  userId: string,
  categoryId: string | null | undefined,
  tx: Tx,
) {
  if (!categoryId) return;
  if (!(await categoryBelongsTo(userId, categoryId, tx))) {
    throw new ApiError("VALIDATION_FAILED", undefined, {
      categoryId: "분야를 찾을 수 없어요.",
    });
  }
}

async function loadDetail(userId: string, journalId: string, tx?: Tx) {
  const row = await findJournalDetail(userId, journalId, tx);
  if (!row) throw new ApiError("NOT_FOUND");
  return toJournalDetail(row, today());
}

export async function listJournals(
  userId: string,
  query: JournalListQuery,
): Promise<Paginated<JournalListItem>> {
  const { rows, total } = await findJournalPage(userId, query);
  const now = today();
  return paginated(
    rows.map(({ contentText, ...row }) => ({
      ...toJournalSummary(row, now),
      snippet:
        query.q && contentText ? makeSnippet(contentText, query.q) : null,
    })),
    query.page,
    total,
  );
}

export async function getJournal(
  userId: string,
  journalId: string,
): Promise<JournalDetail> {
  assertJournalId(journalId);
  return loadDetail(userId, journalId);
}

export async function createJournal(
  userId: string,
  input: JournalInput,
): Promise<{ journal: JournalDetail; isFirstJournal: boolean }> {
  return db.$transaction(async (tx) => {
    await assertCategoryOwned(userId, input.categoryId, tx);
    const isFirstJournal = (await countJournals(userId, tx)) === 0;
    const journalId = await insertJournal(
      userId,
      {
        title: input.title,
        studyDate: isoDateToDbDate(input.studyDate),
        durationMinutes: input.durationMinutes,
        understandingLevel: input.understandingLevel,
        categoryId: input.categoryId,
        content: input.content,
      },
      tx,
    );
    const tagIds = await findOrCreateTagIds(userId, input.tagNames, tx);
    await replaceJournalTags(userId, journalId, tagIds, tx);
    if (input.review) {
      await insertReviewSchedule(
        userId,
        journalId,
        isoDateToDbDate(input.review.nextReviewDate),
        tx,
      );
    }
    return {
      journal: await loadDetail(userId, journalId, tx),
      isFirstJournal,
    };
  });
}

export async function updateJournal(
  userId: string,
  journalId: string,
  patch: JournalPatch,
): Promise<JournalDetail> {
  assertJournalId(journalId);
  const { expectedUpdatedAt, tagNames, studyDate, ...rest } = patch;
  const fields: JournalFields = {
    ...rest,
    ...(studyDate === undefined
      ? {}
      : { studyDate: isoDateToDbDate(studyDate) }),
  };

  return db.$transaction(async (tx) => {
    // URL 리소스(기록) 확인이 본문 값 검증보다 먼저다(D45).
    if (!(await findJournalUpdatedAt(userId, journalId, tx))) {
      throw new ApiError("NOT_FOUND");
    }
    await assertCategoryOwned(userId, patch.categoryId, tx);
    const count = await updateJournalIfUnchanged(
      userId,
      journalId,
      new Date(expectedUpdatedAt),
      fields,
      tx,
    );
    if (count === 0) {
      const current = await findJournalUpdatedAt(userId, journalId, tx);
      if (!current) throw new ApiError("NOT_FOUND");
      throw new ApiError("STALE_WRITE", undefined, undefined, undefined, {
        current: { updatedAt: current.updatedAt.toISOString() },
      });
    }
    if (tagNames !== undefined) {
      const tagIds = await findOrCreateTagIds(userId, tagNames, tx);
      await replaceJournalTags(userId, journalId, tagIds, tx);
    }
    return loadDetail(userId, journalId, tx);
  });
}

/** 기록을 휴지통으로 옮긴다(D75). 이미 휴지통에 있거나 없거나 남의 기록이면 404. */
export async function deleteJournal(userId: string, journalId: string) {
  assertJournalId(journalId);
  if ((await softDeleteJournal(userId, journalId)) === 0) {
    throw new ApiError("NOT_FOUND");
  }
}
