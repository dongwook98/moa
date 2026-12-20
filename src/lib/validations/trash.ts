import { z } from "zod";

/** GET /api/trash 쿼리 */
export const trashListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

export type TrashListQuery = z.infer<typeof trashListQuerySchema>;
