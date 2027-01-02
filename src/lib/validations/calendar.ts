import { z } from "zod";

import { isISOMonth } from "@/lib/dates";

/** GET /api/calendar 쿼리(docs/API.md §5). 없거나 잘못된 month는 400. */
export const calendarQuerySchema = z.object({
  month: z.string().refine(isISOMonth),
});

export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
