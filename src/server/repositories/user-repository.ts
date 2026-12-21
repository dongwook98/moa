import { db } from "@/lib/db";

/**
 * repository 규칙(CLAUDE.md "소유권"): 모든 함수는 userId를 필수 인자로 받고
 * 모든 쿼리 조건에 넣는다. 사용자 테이블은 id 자체가 소유 조건이다.
 */
export function findUserProfile(userId: string) {
  return db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      isDemo: true,
      accounts: {
        where: { providerId: "credential" },
        select: { id: true },
        take: 1,
      },
    },
  });
}

export function findUserCreatedAt(userId: string) {
  return db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { createdAt: true },
  });
}

export function updateUserName(userId: string, name: string) {
  return db.user.update({ where: { id: userId }, data: { name } });
}

/** 연결된 소셜 계정의 공급자 ID 목록(예. "google", "github"). 이메일 비밀번호는 제외한다. */
export async function findLinkedProviders(userId: string) {
  const accounts = await db.account.findMany({
    where: { userId, providerId: { not: "credential" } },
    select: { providerId: true },
  });
  return accounts.map((a) => a.providerId);
}

/**
 * 사용자를 즉시 삭제한다. 세션·연결 계정·기록·분야·태그·복습은 FK CASCADE로 함께 지워진다.
 * 사용자 FK가 없는 verifications 중 값이 사용자 id인 행(비밀번호 재설정 토큰)도 지운다. D23
 */
export async function deleteUserCascade(userId: string) {
  await db.$transaction([
    db.verification.deleteMany({ where: { value: userId } }),
    db.user.delete({ where: { id: userId } }),
  ]);
}
