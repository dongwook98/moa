import type { EditorDocument } from "@/lib/validations/journal";

/**
 * 임시 본문 어댑터. BlockNote를 붙이기 전까지 textarea 글을 줄마다 문단 블록으로 저장한다.
 * 블록 모양은 BlockNote 문단과 같게 맞춰 TASK-004에서 그대로 불러올 수 있게 한다.
 */
export function textToDocument(text: string): EditorDocument {
  if (text.trim() === "") return { type: "doc", version: 1, blocks: [] };
  return {
    type: "doc",
    version: 1,
    blocks: text.split("\n").map((line) => ({
      id: crypto.randomUUID(),
      type: "paragraph",
      props: {},
      content: line === "" ? [] : [{ type: "text", text: line, styles: {} }],
      children: [],
    })),
  };
}

function inlineText(content: unknown): string {
  if (!Array.isArray(content)) return "";
  return content
    .map((item: unknown) =>
      typeof item === "object" &&
      item !== null &&
      "text" in item &&
      typeof item.text === "string"
        ? item.text
        : "",
    )
    .join("");
}

/** 블록마다 한 줄로, 글자만 모은다. */
export function documentToText(doc: EditorDocument): string {
  return doc.blocks.map((block) => inlineText(block.content)).join("\n");
}
