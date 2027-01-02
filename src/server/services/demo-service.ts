import { toPlainText } from "@/features/journal/editor-document/plain-text";
import type { CurrentUser } from "@/lib/auth";
import {
  APP_TIMEZONE,
  isoDateToDbDate,
  todayInTimeZone,
  type ISODate,
} from "@/lib/dates";
import { ApiError } from "@/server/http/errors";
import {
  findDemoUserId,
  newId,
  replaceDemoData,
  type DemoRows,
} from "@/server/repositories/demo-repository";

import { buildDemoSeed, DEMO_USER_NAME, type DemoSeed } from "./demo-seed";

/**
 * 테스트 계정이 할 수 없는 동작(계정 정보 변경·계정 삭제)이면 403 DEMO_FORBIDDEN.
 * Route Handler에서 쓴다. Better Auth 경로는 lib/auth/demo-plugin.ts의 훅이 막는다.
 */
export function assertNotDemo(user: Pick<CurrentUser, "isDemo">) {
  if (user.isDemo) throw new ApiError("DEMO_FORBIDDEN");
}

/**
 * 그 날짜의 APP_TIMEZONE(Asia/Seoul) 시각. "21:00"이면 그날 저녁 9시.
 * lib/dates에 시간대 시각 변환 유틸이 없고, 한국은 서머타임이 없어 오프셋이 항상 +09:00이다.
 * 시드 기록의 작성 시각을 그럴듯하게 만드는 용도라 날짜 경계 계산에는 쓰지 않는다.
 */
function kstTime(date: ISODate, time: string) {
  return new Date(`${date}T${time}:00.000+09:00`);
}

/** 시드(상대 날짜)를 DB 행으로 바꾼다. 미래 시각은 만들지 않는다. */
function toRows(seed: DemoSeed, now: Date): DemoRows {
  const categoryIds = new Map(seed.categories.map((c) => [c.key, newId()]));
  const tagIds = new Map(
    [...new Set(seed.journals.flatMap((j) => j.tagNames))].map((name) => [
      name,
      newId(),
    ]),
  );
  const rows: DemoRows = {
    user: {
      name: DEMO_USER_NAME,
      createdAt: kstTime(seed.userCreatedOn, "09:00"),
    },
    categories: seed.categories.map((c) => ({
      id: categoryIds.get(c.key)!,
      name: c.name,
      color: c.color,
    })),
    tags: [...tagIds].map(([name, id]) => ({ id, name })),
    journals: [],
    journalTags: [],
    schedules: [],
    sessions: [],
  };

  for (const journal of seed.journals) {
    const id = newId();
    const writtenAt = new Date(
      Math.min(kstTime(journal.studyDate, "21:00").getTime(), now.getTime()),
    );
    rows.journals.push({
      id,
      title: journal.title,
      studyDate: isoDateToDbDate(journal.studyDate),
      durationMinutes: journal.durationMinutes,
      understandingLevel: journal.understandingLevel,
      categoryId:
        journal.categoryKey === null
          ? null
          : categoryIds.get(journal.categoryKey)!,
      content: journal.content,
      contentText: toPlainText(journal.content),
      createdAt: writtenAt,
      updatedAt: writtenAt,
    });
    for (const name of journal.tagNames) {
      rows.journalTags.push({ journalId: id, tagId: tagIds.get(name)! });
    }
    if (journal.nextReviewDate !== null) {
      rows.schedules.push({
        journalId: id,
        nextReviewDate: isoDateToDbDate(journal.nextReviewDate),
      });
    }
    for (const session of journal.sessions) {
      rows.sessions.push({
        journalId: id,
        reviewedAt: kstTime(session.reviewedOn, "20:00"),
        understandingLevel: session.understandingLevel,
        memo: session.memo,
        nextReviewDate:
          session.nextReviewDate === null
            ? null
            : isoDateToDbDate(session.nextReviewDate),
      });
    }
  }
  return rows;
}

/** 테스트 계정 데이터를 지우고 오늘(KST) 기준 시드를 다시 넣는다. 계정이 없으면 만든다. */
export async function resetDemoAccount(now: Date = new Date()) {
  const seed = buildDemoSeed(todayInTimeZone(APP_TIMEZONE, now));
  return replaceDemoData(toRows(seed, now));
}

/** 테스트 계정 ID. 아직 없으면(로컬·새 DB) 시드해서 만든다. */
export async function ensureDemoAccount(): Promise<string> {
  return (await findDemoUserId()) ?? (await resetDemoAccount());
}
