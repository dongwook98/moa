import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient, type Prisma } from "@/generated/prisma/client";

// 개발 중 HMR로 모듈이 다시 평가돼도 연결 풀을 하나만 유지한다.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // 잘못된 쿼리 오류에 인자(기록 본문 등)를 펼쳐 쓰지 않게 해 로그에 개인 데이터가 남지 않게 한다.
    errorFormat: "minimal",
  });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

/** repository 함수가 받는 클라이언트. 트랜잭션 안에서는 tx, 밖에서는 db */
export type DbClient = Prisma.TransactionClient | typeof db;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
