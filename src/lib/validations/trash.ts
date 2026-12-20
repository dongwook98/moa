import { z } from "zod";

/** GET /api/trash 쿼리 */
export const trashListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

export type TrashListQuery = z.infer<typeof trashListQuerySchema>;

/**
 * 휴지통 페이지는 URL(?page=)이 원천이다. 잘못된 값은 1페이지로 본다.
 * 서버 페이지와 클라이언트 목록이 함께 쓰므로 "use client" 모듈에 두지 않는다.
 */
export function parseTrashPage(value: string | null | undefined) {
  const parsed = trashListQuerySchema.safeParse({ page: value ?? undefined });
  return parsed.success ? parsed.data.page : 1;
}
