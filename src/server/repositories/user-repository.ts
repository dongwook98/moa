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
