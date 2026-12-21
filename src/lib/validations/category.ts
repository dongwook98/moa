import { z } from "zod";

import { CATEGORY_COLORS } from "@/lib/categories";

/** 분야·태그 입력 검증. 클라이언트 폼과 Route Handler가 같은 스키마를 쓴다(docs/API.md §9). */

export const CATEGORY_NAME_MAX_LENGTH = 50;

const categoryNameSchema = z
  .string({ error: "분야 이름을 입력해 주세요." })
  .trim()
  .min(1, "분야 이름을 입력해 주세요.")
  .max(
    CATEGORY_NAME_MAX_LENGTH,
    `분야 이름은 ${CATEGORY_NAME_MAX_LENGTH}자 이하로 입력해 주세요.`,
  );

const categoryColorSchema = z.enum(CATEGORY_COLORS, {
  error: "색을 골라 주세요.",
});

export const categoryInputSchema = z.object({
  name: categoryNameSchema,
  color: categoryColorSchema,
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** PATCH 본문. 바꿀 값이 하나는 있어야 한다. */
export const categoryPatchSchema = z
  .object({
    name: categoryNameSchema.optional(),
    color: categoryColorSchema.optional(),
  })
  .refine((value) => value.name !== undefined || value.color !== undefined, {
    message: "바꿀 값을 하나 이상 보내 주세요.",
    path: ["name"],
  });

export type CategoryPatch = z.infer<typeof categoryPatchSchema>;

export const TAG_NAME_MAX_LENGTH = 50;

/** GET /api/tags 쿼리. q가 없거나 비어 있으면 이름순 처음 10개. */
export const tagSearchQuerySchema = z.object({
  q: z.string().trim().max(TAG_NAME_MAX_LENGTH).default(""),
});

export type TagSearchQuery = z.infer<typeof tagSearchQuerySchema>;
