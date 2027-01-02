import { randomUUID } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/**
 * 테스트 계정(TECH_SPEC §9.1) 전용 repository.
 * 다른 repository와 달리 특정 사용자의 요청이 아니라 시스템 작업(로그인 버튼·크론)에서 부른다.
 * 그래서 userId 대신 is_demo = true 조건으로 대상을 고르고, 다른 사용자 행은 건드리지 않는다.
 */

/** 표시용이 아닌 고정 주소. .invalid는 실제로 메일이 가지 않는 예약 도메인이다. */
export const DEMO_EMAIL = "demo@moa.invalid";

export async function findDemoUserId(): Promise<string | null> {
  const user = await db.user.findFirst({
    where: { isDemo: true },
    select: { id: true },
  });
  return user?.id ?? null;
}

export type DemoRows = {
  user: { name: string; createdAt: Date };
  categories: { id: string; name: string; color: string }[];
  tags: { id: string; name: string }[];
  journals: (Omit<
    Prisma.JournalCreateManyInput,
    "userId" | "id" | "content"
  > & { id: string; content: Prisma.InputJsonValue })[];
  journalTags: { journalId: string; tagId: string }[];
  schedules: { journalId: string; nextReviewDate: Date }[];
  sessions: Omit<Prisma.ReviewSessionCreateManyInput, "userId" | "id">[];
};

/** 시드 행에 쓸 ID. 관계를 한 번에 createMany로 넣기 위해 미리 만든다. */
export const newId = () => randomUUID();

/**
 * 테스트 계정을 만들거나 찾아서 데이터를 통째로 바꾼다. 한 트랜잭션이라 중간 상태가 보이지 않는다.
 * 세션은 지우지 않는다(보던 리뷰어가 끊기지 않게). 연결된 OAuth 계정은 지운다.
 */
export async function replaceDemoData(rows: DemoRows): Promise<string> {
  return db.$transaction(async (tx) => {
    // 크론과 첫 로그인이 동시에 와도 테스트 계정이 둘 생기지 않게 직렬화한다.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('moa:demo-reset'))`;

    const existing = await tx.user.findFirst({
      where: { isDemo: true },
      select: { id: true },
    });
    const profile = { ...rows.user, image: null, emailVerified: true };
    const userId = existing
      ? (
          await tx.user.update({
            where: { id: existing.id },
            data: profile,
            select: { id: true },
          })
        ).id
      : (
          await tx.user.create({
            data: { ...profile, email: DEMO_EMAIL, isDemo: true },
            select: { id: true },
          })
        ).id;

    // 기록을 지우면 태그 연결·복습 일정·복습 이력도 CASCADE로 지워진다.
    await tx.journal.deleteMany({ where: { userId } });
    await tx.category.deleteMany({ where: { userId } });
    await tx.tag.deleteMany({ where: { userId } });
    await tx.account.deleteMany({ where: { userId } });

    await tx.category.createMany({
      data: rows.categories.map((c) => ({ ...c, userId })),
    });
    await tx.tag.createMany({
      data: rows.tags.map((t) => ({ ...t, userId })),
    });
    await tx.journal.createMany({
      data: rows.journals.map((j) => ({ ...j, userId })),
    });
    await tx.journalTag.createMany({ data: rows.journalTags });
    await tx.reviewSchedule.createMany({
      data: rows.schedules.map((s) => ({ ...s, userId })),
    });
    await tx.reviewSession.createMany({
      data: rows.sessions.map((s) => ({ ...s, userId })),
    });
    return userId;
  });
}
