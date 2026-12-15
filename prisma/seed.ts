// 테스트 계정을 오늘(KST) 기준 시드 상태로 되돌린다. 로컬·프리뷰용(pnpm db:seed).
// 프로덕션은 Vercel Cron이 GET /api/cron/demo-reset으로 같은 함수를 매일 부른다.
import "dotenv/config";

import { db } from "@/lib/db";
import { resetDemoAccount } from "@/server/services/demo-service";

async function main() {
  try {
    await resetDemoAccount();
    console.log("[seed] 테스트 계정을 초기화했어요.");
  } finally {
    await db.$disconnect();
  }
}

void main();
