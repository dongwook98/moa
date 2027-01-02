import {
  BlockNoteSchema,
  createCodeBlockSpec,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  defaultStyleSpecs,
} from "@blocknote/core";

/**
 * MVP 블록만 둔 BlockNote 스키마(TECH_SPEC §4). 스키마에 없는 블록·스타일은 붙여넣기에서도 만들어지지 않는다.
 * 글자색·배경색 스타일은 디자인 토큰 규칙과 맞지 않아 뺀다.
 */
export const journalEditorSchema = BlockNoteSchema.create({
  blockSpecs: {
    paragraph: defaultBlockSpecs.paragraph,
    heading: createHeadingBlockSpec({
      levels: [1, 2, 3],
      allowToggleHeadings: false,
    }),
    bulletListItem: defaultBlockSpecs.bulletListItem,
    numberedListItem: defaultBlockSpecs.numberedListItem,
    checkListItem: defaultBlockSpecs.checkListItem,
    quote: defaultBlockSpecs.quote,
    codeBlock: createCodeBlockSpec({ indentLineWithTab: true }),
    divider: defaultBlockSpecs.divider,
  },
  inlineContentSpecs: {
    text: defaultInlineContentSpecs.text,
    link: defaultInlineContentSpecs.link,
  },
  styleSpecs: {
    bold: defaultStyleSpecs.bold,
    italic: defaultStyleSpecs.italic,
    underline: defaultStyleSpecs.underline,
    strike: defaultStyleSpecs.strike,
    code: defaultStyleSpecs.code,
  },
});

export type JournalEditorSchema = typeof journalEditorSchema;
export type JournalEditor = JournalEditorSchema["BlockNoteEditor"];
export type JournalEditorBlock = JournalEditorSchema["Block"];
export type JournalEditorPartialBlock = JournalEditorSchema["PartialBlock"];
