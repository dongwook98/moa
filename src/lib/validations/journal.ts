import { z } from "zod";

import { isISODate } from "@/lib/dates";

/** 학습 기록 입력 검증. 클라이언트 폼과 Route Handler가 같은 스키마를 쓴다(docs/API.md §4). */

const MAX_DOCUMENT_BYTES = 1024 * 1024;

const DOCUMENT_ERROR = { error: "본문 형식이 올바르지 않아요." };

const isoDate = z
  .string({ error: "날짜 형식이 올바르지 않아요." })
  .refine(isISODate, { message: "날짜 형식이 올바르지 않아요." });

/**
 * 에디터 문서. 블록 내부 구조와 허용 블록 타입 검증은 BlockNote 도입과 함께 추가한다(TASK-004).
 */
export const editorDocumentSchema = z
  .object({
    type: z.literal("doc", DOCUMENT_ERROR),
    version: z.literal(1, DOCUMENT_ERROR),
    blocks: z.array(
      z.looseObject({ id: z.string(), type: z.string() }, DOCUMENT_ERROR),
      DOCUMENT_ERROR,
    ),
  })
  .refine(
    (doc) =>
      new TextEncoder().encode(JSON.stringify(doc)).length <=
      MAX_DOCUMENT_BYTES,
    { message: "본문이 너무 길어요." },
  );

export type EditorDocument = z.infer<typeof editorDocumentSchema>;

export const journalInputSchema = z.object({
  title: z.string().trim().max(200, "200자 이하로 입력해 주세요."),
  studyDate: isoDate,
  durationMinutes: z
    .number({ error: "숫자로 입력해 주세요." })
    .int("분 단위 정수로 입력해 주세요.")
    .min(0, "0분 이상으로 입력해 주세요.")
    .max(1440, "하루(1440분) 이하로 입력해 주세요.")
    .nullable(),
  categoryId: z.uuid("분야를 다시 골라 주세요.").nullable(),
  tagNames: z
    .array(
      z
        .string()
        .trim()
        .min(1, "태그를 입력해 주세요.")
        .max(50, "태그는 50자 이하로 입력해 주세요."),
    )
    .max(10, "태그는 10개까지 달 수 있어요."),
  understandingLevel: z
    .number({ error: "이해도를 다시 골라 주세요." })
    .int("이해도를 다시 골라 주세요.")
    .min(1, "이해도를 다시 골라 주세요.")
    .max(5, "이해도를 다시 골라 주세요.")
    .nullable(),
  content: editorDocumentSchema,
  review: z.object({ nextReviewDate: isoDate }).nullable(),
});

export type JournalInput = z.infer<typeof journalInputSchema>;

/** PATCH 본문. 복습 일정은 이 엔드포인트에서 받지 않는다(docs/API.md §6). */
export const journalPatchSchema = journalInputSchema
  .omit({ review: true })
  .partial()
  .extend({
    expectedUpdatedAt: z.iso.datetime({
      error: "수정 시각이 올바르지 않아요. 새로고침해 주세요.",
    }),
  });

export type JournalPatch = z.infer<typeof journalPatchSchema>;

export const JOURNAL_SORTS = ["studyDate", "updatedAt"] as const;

/** GET /api/journals 쿼리(docs/API.md §4). URL searchParams도 이 스키마로 읽는다. */
export const journalListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    // 빈 검색어는 검색하지 않는 것으로 본다.
    q: z
      .string()
      .trim()
      .max(100)
      .optional()
      .transform((q) => q || undefined),
    from: isoDate.optional(),
    to: isoDate.optional(),
    categoryId: z.union([z.uuid(), z.literal("none")]).optional(),
    tagId: z.uuid().optional(),
    sort: z.enum(JOURNAL_SORTS).default("studyDate"),
  })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["to"] });

export type JournalListQuery = z.infer<typeof journalListQuerySchema>;
