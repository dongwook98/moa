// 기존 기록의 content_text(검색용 일반 텍스트)를 content에서 다시 계산한다(TECH_SPEC §3.2, D76).
// 마이그레이션 뒤 한 번 실행한다: pnpm db:backfill-content-text. 몇 번 돌려도 결과가 같다.
// 로그에는 개수만 남기고 본문은 찍지 않는다.
import "dotenv/config";

import { db } from "@/lib/db";
import { backfillContentText } from "@/server/services/content-text-backfill";

backfillContentText()
  .then(({ scanned, updated, skipped }) => {
    console.log(
      `[backfill] 기록 ${scanned}건 확인, ${updated}건 갱신, 형식 오류 ${skipped}건 건너뜀`,
    );
  })
  .catch((error: unknown) => {
    console.error(
      "[backfill] 실패:",
      error instanceof Error ? error.name : "unknown",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
