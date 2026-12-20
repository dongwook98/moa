import { toPlainText } from "@/features/journal/editor-document/plain-text";
import { editorDocumentSchema } from "@/features/journal/editor-document/schema";
import { db } from "@/lib/db";

const BATCH_SIZE = 100;

export type BackfillResult = {
  scanned: number;
  updated: number;
  skipped: number;
};

/**
 * 모든 기록의 content_text(검색용 일반 텍스트)를 content에서 다시 계산한다(D76).
 * 운영 스크립트 전용이라 userId 범위 없이 전체를 돈다. 몇 번 돌려도 결과가 같다.
 */
export async function backfillContentText(): Promise<BackfillResult> {
  const result: BackfillResult = { scanned: 0, updated: 0, skipped: 0 };
  let cursor: string | undefined;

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
      result.scanned += 1;
      const parsed = editorDocumentSchema.safeParse(row.content);
      if (!parsed.success) {
        result.skipped += 1;
        continue;
      }
      const contentText = toPlainText(parsed.data);
      if (contentText === row.contentText) continue;
      // updatedAt은 낙관적 잠금·정렬 기준이라 바꾸지 않는다. @updatedAt 자동 갱신을 피하려고 원래 값을 그대로 넘긴다.
      await db.journal.updateMany({
        where: { id: row.id },
        data: { contentText, updatedAt: row.updatedAt },
      });
      result.updated += 1;
    }
    cursor = rows[rows.length - 1].id;
  }
  return result;
}
