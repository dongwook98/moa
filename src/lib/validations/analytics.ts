import { z } from "zod";

import { daysBetween, isISODate, type ISODate } from "@/lib/dates";

/** GET /api/analytics 쿼리(docs/API.md §8). 클라이언트와 Route Handler가 같은 스키마를 쓴다. */

export const ANALYTICS_PRESETS = ["week", "month", "30d", "custom"] as const;
export type AnalyticsPreset = (typeof ANALYTICS_PRESETS)[number];

/** 직접 선택 기간의 최대 일수(양 끝 포함) */
export const MAX_CUSTOM_DAYS = 366;

export type AnalyticsQuery =
  | { preset: "week" }
  | { preset: "month" }
  | { preset: "30d" }
  | { preset: "custom"; from: ISODate; to: ISODate };

export const analyticsQuerySchema = z
  .object({
    preset: z.enum(ANALYTICS_PRESETS).default("week"),
    from: z.string().optional(),
    to: z.string().optional(),
  })
  .transform((query, ctx): AnalyticsQuery => {
    if (query.preset !== "custom") return { preset: query.preset };
    const { from, to } = query;
    if (
      !from ||
      !to ||
      !isISODate(from) ||
      !isISODate(to) ||
      daysBetween(from, to) < 0 ||
      daysBetween(from, to) + 1 > MAX_CUSTOM_DAYS
    ) {
      ctx.addIssue({ code: "custom", message: "기간을 확인해 주세요." });
      return z.NEVER;
    }
    return { preset: "custom", from, to };
  });
