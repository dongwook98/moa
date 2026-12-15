import { z } from "zod";

/**
 * 저장 문서(journals.content) 구조와 허용 블록 검증(TECH_SPEC §4).
 * 서버·클라이언트 공용이라 BlockNote를 import하지 않는다.
 */

export const EDITOR_DOCUMENT_VERSION = 1;

/** 블록 중첩 한도. 재귀 검증이 깊은 입력에서 스택을 넘지 않게 한다. */
export const MAX_NESTING_DEPTH = 8;

const DOCUMENT_ERROR = "본문 형식이 올바르지 않아요.";

const MAX_DOCUMENT_BYTES = 1024 * 1024;

const SAFE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/** 링크로 둘 수 있는 주소인지. 절대 주소의 http(s)·mailto만 허용한다. */
export function isSafeHref(href: string): boolean {
  try {
    return SAFE_LINK_PROTOCOLS.has(new URL(href).protocol);
  } catch {
    return false;
  }
}

export const EDITOR_STYLES = [
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
] as const;

export type EditorStyle = (typeof EDITOR_STYLES)[number];
export type EditorStyles = Partial<Record<EditorStyle, true>>;
export type EditorText = { type: "text"; text: string; styles: EditorStyles };
export type EditorLink = { type: "link"; href: string; content: EditorText[] };
export type EditorInline = EditorText | EditorLink;
export type HeadingLevel = 1 | 2 | 3;

type NoProps = Record<string, never>;

// Prisma JSON 타입과 오갈 수 있게 interface 대신 객체 리터럴 타입으로 둔다.
// 재귀 타입이라 제네릭 별칭으로 묶지 않고 블록마다 적는다.
export type EditorBlock =
  | {
      id: string;
      type: "paragraph";
      props: NoProps;
      content: EditorInline[];
      children: EditorBlock[];
    }
  | {
      id: string;
      type: "heading";
      props: { level: HeadingLevel };
      content: EditorInline[];
      children: EditorBlock[];
    }
  | {
      id: string;
      type: "bulletListItem";
      props: NoProps;
      content: EditorInline[];
      children: EditorBlock[];
    }
  | {
      id: string;
      type: "numberedListItem";
      props: { start?: number };
      content: EditorInline[];
      children: EditorBlock[];
    }
  | {
      id: string;
      type: "checkListItem";
      props: { checked: boolean };
      content: EditorInline[];
      children: EditorBlock[];
    }
  | {
      id: string;
      type: "quote";
      props: NoProps;
      content: EditorInline[];
      children: EditorBlock[];
    }
  | {
      id: string;
      type: "codeBlock";
      props: { language: string };
      content: EditorText[];
      children: EditorBlock[];
    }
  | { id: string; type: "divider"; props: NoProps; children: EditorBlock[] };

export type EditorBlockType = EditorBlock["type"];

export type EditorDocument = {
  type: "doc";
  version: typeof EDITOR_DOCUMENT_VERSION;
  blocks: EditorBlock[];
};

const styles = z.strictObject(
  Object.fromEntries(
    EDITOR_STYLES.map((style) => [style, z.literal(true).optional()]),
  ) as Record<EditorStyle, z.ZodOptional<z.ZodLiteral<true>>>,
);

const styledText = z.strictObject({
  type: z.literal("text"),
  text: z.string(),
  styles: styles.default({}),
});

const plainText = z.strictObject({
  type: z.literal("text"),
  text: z.string(),
  styles: z.strictObject({}).default({}),
});

const link = z.strictObject({
  type: z.literal("link"),
  href: z.string().refine(isSafeHref),
  content: z.array(styledText),
});

const inlineContent = z.array(z.discriminatedUnion("type", [styledText, link]));

const noProps = z.strictObject({}).default({});

function blocksSchema(
  children: z.ZodType<EditorBlock[], unknown>,
): z.ZodType<EditorBlock[], unknown> {
  const base = { id: z.string().min(1).max(100), children };
  return z.array(
    z.discriminatedUnion("type", [
      z.strictObject({
        ...base,
        type: z.literal("paragraph"),
        props: noProps,
        content: inlineContent,
      }),
      z.strictObject({
        ...base,
        type: z.literal("heading"),
        props: z.strictObject({
          level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        }),
        content: inlineContent,
      }),
      z.strictObject({
        ...base,
        type: z.literal("bulletListItem"),
        props: noProps,
        content: inlineContent,
      }),
      z.strictObject({
        ...base,
        type: z.literal("numberedListItem"),
        props: z.strictObject({ start: z.int().min(1).optional() }).default({}),
        content: inlineContent,
      }),
      z.strictObject({
        ...base,
        type: z.literal("checkListItem"),
        props: z.strictObject({ checked: z.boolean() }),
        content: inlineContent,
      }),
      z.strictObject({
        ...base,
        type: z.literal("quote"),
        props: noProps,
        content: inlineContent,
      }),
      z.strictObject({
        ...base,
        type: z.literal("codeBlock"),
        props: z.strictObject({ language: z.string().max(50) }),
        content: z.array(plainText),
      }),
      z.strictObject({
        ...base,
        type: z.literal("divider"),
        props: noProps,
      }),
    ]),
  );
}

// 가장 깊은 블록은 children을 가질 수 없다. 한 단계씩 감싸 MAX_NESTING_DEPTH까지 허용한다.
let blocks = blocksSchema(z.array(z.never()).default([]));
for (let depth = 0; depth < MAX_NESTING_DEPTH; depth++) {
  blocks = blocksSchema(blocks.default([]));
}

const documentShape = z.strictObject({
  type: z.literal("doc"),
  version: z.literal(EDITOR_DOCUMENT_VERSION),
  blocks,
});

/**
 * 저장 문서 검증. 직렬화 크기 1MB 이하(API §4). 어느 부분이 틀렸든 한 문장의 오류만 낸다(폼의 본문 필드에 그대로 표시).
 * 버전이 오르면 여기서 이전 버전 문서를 변환한다.
 */
export const editorDocumentSchema = z
  .unknown()
  .transform((value, ctx): EditorDocument => {
    // 크기를 먼저 재서 큰 입력은 블록 검증 전에 거부한다.
    const bytes = new TextEncoder().encode(JSON.stringify(value) ?? "").length;
    if (bytes > MAX_DOCUMENT_BYTES) {
      ctx.addIssue({ code: "custom", message: "본문이 너무 길어요." });
      return z.NEVER;
    }
    const result = documentShape.safeParse(value);
    if (!result.success) {
      ctx.addIssue({ code: "custom", message: DOCUMENT_ERROR });
      return z.NEVER;
    }
    return result.data;
  });
