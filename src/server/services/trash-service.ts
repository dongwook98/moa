import { APP_TIMEZONE, dbDateToISODate, type ISODate } from "@/lib/dates";
import { paginated, type Paginated } from "@/lib/pagination";
import { trashDaysLeft, trashPurgeBefore } from "@/lib/trash";
import { ApiError } from "@/server/http/errors";
import {
  findTrashPage,
  purgeAllTrashedJournals,
  purgeExpiredTrashedJournals,
  purgeTrashedJournal,
  restoreJournal,
} from "@/server/repositories/journal-repository";

import { assertJournalId } from "./journal-service";

/** docs/API.md §13 응답 타입 */
export type TrashItem = {
  id: string;
  title: string;
  studyDate: ISODate;
  deletedAt: string;
  /** 영구 삭제까지 남은 일수(KST 날짜 기준). 0이면 오늘까지 보관 */
  daysLeft: number;
};

export async function listTrash(
  userId: string,
  page: number,
): Promise<Paginated<TrashItem>> {
  const { rows, total } = await findTrashPage(userId, page);
  const now = new Date();
  return paginated(
    rows.flatMap((row) =>
      // deletedAt이 NULL인 행은 where 조건상 오지 않는다. 타입을 좁히기 위한 확인이다.
      row.deletedAt
        ? [
            {
              id: row.id,
              title: row.title,
              studyDate: dbDateToISODate(row.studyDate),
              deletedAt: row.deletedAt.toISOString(),
              daysLeft: trashDaysLeft(row.deletedAt, APP_TIMEZONE, now),
            },
          ]
        : [],
    ),
    page,
    total,
  );
}

/** 휴지통에 없는 기록(살아 있는 기록 포함)·없는 기록·남의 기록은 404 */
export async function restoreFromTrash(userId: string, journalId: string) {
  assertJournalId(journalId);
  if ((await restoreJournal(userId, journalId)) === 0) {
    throw new ApiError("NOT_FOUND");
  }
}

/** 휴지통에 없는 기록(살아 있는 기록 포함)·없는 기록·남의 기록은 404 */
export async function purgeFromTrash(userId: string, journalId: string) {
  assertJournalId(journalId);
  if ((await purgeTrashedJournal(userId, journalId)) === 0) {
    throw new ApiError("NOT_FOUND");
  }
}

export async function emptyTrash(userId: string) {
  await purgeAllTrashedJournals(userId);
}

/** 크론 전용: 보관 30일이 지난 기록을 모든 사용자에 걸쳐 영구 삭제하고 개수를 돌려준다. */
export function purgeExpiredTrash(now: Date = new Date()) {
  return purgeExpiredTrashedJournals(trashPurgeBefore(APP_TIMEZONE, now));
}
