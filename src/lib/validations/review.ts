import { z } from "zod";

import { isISODate } from "@/lib/dates";

/** 복습 입력 검증(docs/API.md §6). "오늘 이후" 규칙은 서버 시각이 필요해 service에서 확인한다. */

const isoDate = z
  .string({ error: "날짜 형식이 올바르지 않아요." })
  .refine(isISODate, { message: "날짜 형식이 올바르지 않아요." });

export const reviewScheduleInputSchema = z.object({
  nextReviewDate: isoDate,
});

export type ReviewScheduleInput = z.infer<typeof reviewScheduleInputSchema>;

export const reviewSessionInputSchema = z.object({
  understandingLevel: z
    .number({ error: "이해도를 다시 골라 주세요." })
    .int("이해도를 다시 골라 주세요.")
    .min(1, "이해도를 다시 골라 주세요.")
    .max(5, "이해도를 다시 골라 주세요.")
    .nullable(),
  // 비우면 메모 없음(null)으로 저장한다.
  memo: z
    .string()
    .trim()
    .max(1000, "메모는 1000자 이하로 입력해 주세요.")
    .nullable()
    .transform((memo) => (memo ? memo : null)),
  // null = 복습 끝내기
  nextReviewDate: isoDate.nullable(),
});

export type ReviewSessionInput = z.input<typeof reviewSessionInputSchema>;
export type ParsedReviewSessionInput = z.infer<typeof reviewSessionInputSchema>;

export const REVIEW_TABS = ["today", "upcoming", "done"] as const;
export type ReviewTab = (typeof REVIEW_TABS)[number];

/** GET /api/reviews 쿼리. page는 upcoming·done에서만 쓴다. */
export const reviewListQuerySchema = z.object({
  tab: z.enum(REVIEW_TABS).default("today"),
  page: z.coerce.number().int().min(1).default(1),
});

export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;
