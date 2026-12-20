import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { PAGE_SIZE } from "@/lib/pagination";

import { journalSummarySelect } from "./journal-repository";

/**
 * repository 규칙(CLAUDE.md "소유권"): 모든 함수는 userId를 필수 인자로 받고
 * 모든 쿼리 조건에 넣는다. 트랜잭션 안에서 부를 때는 client로 tx를 넘긴다.
 */
type Client = Prisma.TransactionClient | typeof db;

/** 예정일 오름차순, 같은 날은 학습일·생성 순으로 고정한다. */
const dueOrder: Prisma.JournalOrderByWithRelationInput[] = [
  { reviewSchedule: { nextReviewDate: "asc" } },
  { studyDate: "asc" },
  { createdAt: "asc" },
  { id: "asc" },
];

/** 다음 복습일이 today 이하(지연 + 오늘)인 내 기록 전부 */
export function findDueJournals(userId: string, today: Date) {
  return db.journal.findMany({
    where: {
      userId,
      deletedAt: null,
      reviewSchedule: { nextReviewDate: { lte: today } },
    },
    select: journalSummarySelect,
    orderBy: dueOrder,
  });
}

/** 다음 복습일이 today 이후(내일부터)인 내 기록 한 페이지 */
export async function findUpcomingJournalPage(
  userId: string,
  today: Date,
  page: number,
) {
  const where = {
    userId,
    deletedAt: null,
    reviewSchedule: { nextReviewDate: { gt: today } },
  } satisfies Prisma.JournalWhereInput;
  const [rows, total] = await db.$transaction([
    db.journal.findMany({
      where,
      select: journalSummarySelect,
      orderBy: dueOrder,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.journal.count({ where }),
  ]);
  return { rows, total };
}

/** today 이후 가장 가까운 복습일. 없으면 null */
export async function findNextUpcomingDate(userId: string, today: Date) {
  const row = await db.reviewSchedule.findFirst({
    where: {
      userId,
      nextReviewDate: { gt: today },
      journal: { deletedAt: null },
    },
    select: { nextReviewDate: true },
    orderBy: { nextReviewDate: "asc" },
  });
  return row?.nextReviewDate ?? null;
}

export const reviewSessionSelect = {
  id: true,
  reviewedAt: true,
  understandingLevel: true,
  memo: true,
  nextReviewDate: true,
} satisfies Prisma.ReviewSessionSelect;

/** 내 복습 이력 한 페이지, 복습 시각 내림차순 */
export async function findSessionPage(userId: string, page: number) {
  const where = {
    userId,
    journal: { deletedAt: null },
  } satisfies Prisma.ReviewSessionWhereInput;
  const [rows, total] = await db.$transaction([
    db.reviewSession.findMany({
      where,
      select: {
        ...reviewSessionSelect,
        journal: {
          select: {
            id: true,
            title: true,
            category: { select: { id: true, name: true, color: true } },
          },
        },
      },
      orderBy: [{ reviewedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.reviewSession.count({ where }),
  ]);
  return { rows, total };
}

export async function journalBelongsTo(
  userId: string,
  journalId: string,
  client: Client = db,
) {
  const journal = await client.journal.findFirst({
    where: { id: journalId, userId, deletedAt: null },
    select: { id: true },
  });
  return journal !== null;
}

/** 일정 생성 또는 변경. journalId는 journalBelongsTo(userId, ...)로 확인한 내 기록이어야 한다. */
export async function upsertReviewSchedule(
  userId: string,
  journalId: string,
  nextReviewDate: Date,
  client: Client = db,
) {
  await client.reviewSchedule.upsert({
    where: { journalId, userId },
    create: { userId, journalId, nextReviewDate },
    update: { nextReviewDate },
  });
}

export async function deleteReviewSchedule(
  userId: string,
  journalId: string,
  client: Client = db,
) {
  await client.reviewSchedule.deleteMany({ where: { journalId, userId } });
}

export function countReviewSessions(userId: string, client: Client = db) {
  return client.reviewSession.count({
    where: { userId, journal: { deletedAt: null } },
  });
}

export function insertReviewSession(
  userId: string,
  journalId: string,
  data: {
    reviewedAt: Date;
    understandingLevel: number | null;
    memo: string | null;
    nextReviewDate: Date | null;
  },
  client: Client,
) {
  return client.reviewSession.create({
    data: { userId, journalId, ...data },
    select: reviewSessionSelect,
  });
}
