// 기존 기록의 content_text(검색용 일반 텍스트)를 content에서 다시 계산한다(TECH_SPEC §3.2, D76).
// 마이그레이션 뒤 한 번 실행한다: pnpm db:backfill-content-text. 몇 번 돌려도 결과가 같다.
// 로그에는 개수만 남기고 본문은 찍지 않는다.
import "dotenv/config";

import { toPlainText } from "@/features/journal/editor-document/plain-text";
import { editorDocumentSchema } from "@/features/journal/editor-document/schema";
import { db } from "@/lib/db";

const BATCH_SIZE = 100;

async function main() {
  let cursor: string | undefined;
  let scanned = 0;
  let updated = 0;
  let skipped = 0;

  for (;;) {
    // 휴지통 기록도 복원하면 검색돼야 하므로 deletedAt과 상관없이 모두 처리한다.
    const rows = await db.journal.findMany({
      select: { id: true, content: true, contentText: true, updatedAt: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    if (rows.length === 0) break;

    for (const row of rows) {
      scanned += 1;
      const parsed = editorDocumentSchema.safeParse(row.content);
      if (!parsed.success) {
        skipped += 1;
        continue;
      }
      const contentText = toPlainText(parsed.data);
      if (contentText === row.contentText) continue;
      // updatedAt은 낙관적 잠금·정렬 기준이라 바꾸지 않는다. @updatedAt 자동 갱신을 피하려고 원래 값을 그대로 넘긴다.
      await db.journal.updateMany({
        where: { id: row.id },
        data: { contentText, updatedAt: row.updatedAt },
      });
      updated += 1;
    }
    cursor = rows[rows.length - 1].id;
  }

  console.log(
    `[backfill] 기록 ${scanned}건 확인, ${updated}건 갱신, 형식 오류 ${skipped}건 건너뜀`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(
      "[backfill] 실패:",
      error instanceof Error ? error.name : "unknown",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
