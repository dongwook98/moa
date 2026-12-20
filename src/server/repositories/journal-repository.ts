import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toPlainText } from "@/features/journal/editor-document/plain-text";
import { isoDateToDbDate } from "@/lib/dates";
import { PAGE_SIZE } from "@/lib/pagination";
import type {
  EditorDocument,
  JournalListQuery,
} from "@/lib/validations/journal";

/**
 * repository 규칙(CLAUDE.md "소유권"): 모든 함수는 userId를 필수 인자로 받고
 * 모든 쿼리 조건에 넣는다. 트랜잭션 안에서 부를 때는 client로 tx를 넘긴다.
 */
type Client = Prisma.TransactionClient | typeof db;

export const journalSummarySelect = {
  id: true,
  title: true,
  studyDate: true,
  durationMinutes: true,
  understandingLevel: true,
  updatedAt: true,
  category: { select: { id: true, name: true, color: true } },
  tags: {
    select: { tag: { select: { id: true, name: true } } },
    orderBy: { tag: { name: "asc" } },
  },
  reviewSchedule: { select: { nextReviewDate: true } },
  // 현재 이해도 계산용: 이해도를 남긴 가장 최근 복습 1건
  reviewSessions: {
    where: { understandingLevel: { not: null } },
    select: { understandingLevel: true },
    orderBy: { reviewedAt: "desc" },
    take: 1,
  },
} satisfies Prisma.JournalSelect;

export const journalDetailSelect = {
  ...journalSummarySelect,
  content: true,
  createdAt: true,
  reviewSessions: {
    select: {
      id: true,
      reviewedAt: true,
      understandingLevel: true,
      memo: true,
      nextReviewDate: true,
    },
    orderBy: { reviewedAt: "desc" },
  },
} satisfies Prisma.JournalSelect;

export type JournalSummaryRow = Prisma.JournalGetPayload<{
  select: typeof journalSummarySelect;
}>;
export type JournalDetailRow = Prisma.JournalGetPayload<{
  select: typeof journalDetailSelect;
}>;

/** 학습일순은 같은 날 안에서 생성 시각 내림차순(docs/API.md §4). id는 동점 처리용. */
const listOrder: Record<
  JournalListQuery["sort"],
  Prisma.JournalOrderByWithRelationInput[]
> = {
  studyDate: [{ studyDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  updatedAt: [{ updatedAt: "desc" }, { id: "desc" }],
};

/** LIKE 패턴에서 \ · % · _를 글자 그대로 찾도록 이스케이프한다(PostgreSQL 기본 ESCAPE '\'). */
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function findJournalPage(
  userId: string,
  { page, q, from, to, categoryId, tagId, sort }: JournalListQuery,
) {
  const where: Prisma.JournalWhereInput = {
    userId,
    deletedAt: null,
    // 제목 또는 본문(content_text) ILIKE '%q%'. Prisma는 와일드카드를 이스케이프하지 않으므로 직접 한다.
    ...(q && {
      OR: [
        { title: { contains: escapeLike(q), mode: "insensitive" } },
        { contentText: { contains: escapeLike(q), mode: "insensitive" } },
      ],
    }),
    ...((from || to) && {
      studyDate: {
        ...(from && { gte: isoDateToDbDate(from) }),
        ...(to && { lte: isoDateToDbDate(to) }),
      },
    }),
    ...(categoryId && {
      categoryId: categoryId === "none" ? null : categoryId,
    }),
    ...(tagId && { tags: { some: { tagId } } }),
  };
  const [rows, total] = await db.$transaction([
    db.journal.findMany({
      where,
      // 스니펫 계산용 본문은 검색할 때만 읽고, 응답에는 싣지 않는다.
      select: { ...journalSummarySelect, ...(q && { contentText: true }) },
      orderBy: listOrder[sort],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.journal.count({ where }),
  ]);
  return { rows, total };
}

export function findJournalDetail(
  userId: string,
  journalId: string,
  client: Client = db,
) {
  return client.journal.findFirst({
    where: { id: journalId, userId, deletedAt: null },
    select: journalDetailSelect,
  });
}

export function findJournalUpdatedAt(
  userId: string,
  journalId: string,
  client: Client = db,
) {
  return client.journal.findFirst({
    where: { id: journalId, userId, deletedAt: null },
    select: { updatedAt: true },
  });
}

/** 최근에 만든 내 기록 take개, 생성 시각 내림차순(docs/API.md §7) */
export function findRecentJournals(userId: string, take: number) {
  return db.journal.findMany({
    where: { userId, deletedAt: null },
    select: journalSummarySelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });
}

export function countJournals(userId: string, client: Client = db) {
  return client.journal.count({ where: { userId, deletedAt: null } });
}

export async function categoryBelongsTo(
  userId: string,
  categoryId: string,
  client: Client = db,
) {
  const category = await client.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  return category !== null;
}

export type JournalFields = {
  title?: string;
  studyDate?: Date;
  durationMinutes?: number | null;
  understandingLevel?: number | null;
  categoryId?: string | null;
  content?: EditorDocument;
};

/**
 * 에디터 문서는 JSON으로 파싱·검증된 값이라 그대로 JSONB에 넣는다.
 * 검색용 content_text는 content와 어긋나지 않도록 content를 쓸 때 여기서만 만든다(D76).
 */
function contentColumns(content: EditorDocument) {
  return {
    content: content as Prisma.InputJsonValue,
    contentText: toPlainText(content),
  };
}

function toData<T extends JournalFields>(fields: T) {
  const { content, ...rest } = fields;
  return content === undefined ? rest : { ...rest, ...contentColumns(content) };
}

export async function insertJournal(
  userId: string,
  fields: Required<JournalFields>,
  client: Client,
) {
  const { id } = await client.journal.create({
    data: {
      userId,
      ...fields,
      ...contentColumns(fields.content),
    },
    select: { id: true },
  });
  return id;
}

/**
 * 낙관적 잠금: 불러온 시점의 updatedAt과 같을 때만 고친다. 0이면 없음·타인 소유·이미 수정됨.
 */
export async function updateJournalIfUnchanged(
  userId: string,
  journalId: string,
  expectedUpdatedAt: Date,
  fields: JournalFields,
  client: Client,
) {
  const { count } = await client.journal.updateMany({
    where: {
      id: journalId,
      userId,
      deletedAt: null,
      updatedAt: expectedUpdatedAt,
    },
    // 태그만 바꿔도 수정 시각이 바뀌어야 다른 탭의 저장이 409가 된다.
    data: { ...toData(fields), updatedAt: new Date() },
  });
  return count;
}

/** 휴지통으로 옮긴다. 0이면 없음·타인 소유·이미 휴지통. */
export async function softDeleteJournal(userId: string, journalId: string) {
  const { count } = await db.journal.updateMany({
    where: { id: journalId, userId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return count;
}

/** 휴지통에서 꺼낸다. 0이면 휴지통에 없음·없는 기록·타인 소유. */
export async function restoreJournal(userId: string, journalId: string) {
  const { count } = await db.journal.updateMany({
    where: { id: journalId, userId, deletedAt: { not: null } },
    data: { deletedAt: null },
  });
  return count;
}

export const trashItemSelect = {
  id: true,
  title: true,
  studyDate: true,
  deletedAt: true,
} satisfies Prisma.JournalSelect;

/** 내 휴지통 한 페이지, 삭제 시각 내림차순 */
export async function findTrashPage(userId: string, page: number) {
  const where = {
    userId,
    deletedAt: { not: null },
  } satisfies Prisma.JournalWhereInput;
  const [rows, total] = await db.$transaction([
    db.journal.findMany({
      where,
      select: trashItemSelect,
      orderBy: [{ deletedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.journal.count({ where }),
  ]);
  return { rows, total };
}

/**
 * 기록을 영구 삭제하는 유일한 경로. 개별 영구 삭제·휴지통 비우기·만료 정리가 모두 여기를 거친다.
 * 태그 연결·복습 일정·복습 이력은 DB의 ON DELETE CASCADE로 함께 지워진다.
 * TODO(이미지 첨부): 첨부 파일 삭제를 여기에 붙인다. 호출부는 where만 넘기므로 한 곳만 고치면 된다.
 * 계정 삭제(user-repository)·데모 초기화는 사용자 단위 삭제라 이 경로를 거치지 않는다.
 */
async function purgeJournals(where: Prisma.JournalWhereInput) {
  const { count } = await db.journal.deleteMany({ where });
  return count;
}

/** 휴지통에 있는 내 기록 하나를 영구 삭제한다. 0이면 휴지통에 없음·없는 기록·타인 소유. */
export function purgeTrashedJournal(userId: string, journalId: string) {
  return purgeJournals({ id: journalId, userId, deletedAt: { not: null } });
}

/** 내 휴지통을 비운다. */
export function purgeAllTrashedJournals(userId: string) {
  return purgeJournals({ userId, deletedAt: { not: null } });
}

/**
 * 보관 기간이 지난 휴지통 기록을 모든 사용자에 걸쳐 영구 삭제한다.
 * 크론에는 사용자 컨텍스트가 없어 userId 없이 부르는 유일한 repository 함수다
 * (docs/TECH_SPEC.md §3.3). 호출부는 크론 Route Handler뿐이다.
 */
export function purgeExpiredTrashedJournals(deletedBefore: Date) {
  return purgeJournals({ deletedAt: { not: null, lt: deletedBefore } });
}

/**
 * 이름으로 태그를 찾고 없으면 만든다. 대소문자·앞뒤 공백을 무시하고 매칭하며,
 * 새로 만들 때는 입력한 표기를 유지한다(TECH_SPEC §3.3). 동시에 같은 이름을 만들어도
 * 표현식 UNIQUE 인덱스와 ON CONFLICT로 하나만 남는다.
 */
export async function findOrCreateTagIds(
  userId: string,
  names: string[],
  client: Client,
): Promise<string[]> {
  if (names.length === 0) return [];
  await client.$executeRaw`
    INSERT INTO "tags" ("id", "user_id", "name")
    SELECT gen_random_uuid(), ${userId}::uuid, trim(n)
    FROM unnest(${names}::text[]) AS n
    ON CONFLICT ("user_id", lower(trim("name"))) DO NOTHING`;
  const rows = await client.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "tags"
    WHERE "user_id" = ${userId}::uuid
      AND lower(trim("name")) IN (SELECT lower(trim(n)) FROM unnest(${names}::text[]) AS n)`;
  return rows.map((row) => row.id);
}

/**
 * 내 기록의 태그 연결을 통째로 바꾼다. 내 기록이 아니면 아무것도 바꾸지 않고 false.
 * tagIds는 findOrCreateTagIds(userId, ...)로 얻은 내 태그여야 한다.
 */
export async function replaceJournalTags(
  userId: string,
  journalId: string,
  tagIds: string[],
  client: Client,
) {
  const owned = await client.journal.count({
    where: { id: journalId, userId, deletedAt: null },
  });
  if (owned === 0) return false;
  await client.journalTag.deleteMany({
    where: { journalId, journal: { userId } },
  });
  if (tagIds.length > 0) {
    await client.journalTag.createMany({
      data: tagIds.map((tagId) => ({ journalId, tagId })),
    });
  }
  return true;
}

export async function insertReviewSchedule(
  userId: string,
  journalId: string,
  nextReviewDate: Date,
  client: Client,
) {
  await client.reviewSchedule.create({
    data: { userId, journalId, nextReviewDate },
  });
}
