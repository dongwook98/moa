"use client";

import "@blocknote/shadcn/style.css";
import "./journal-editor.css";

import { filterSuggestionItems } from "@blocknote/core";
import { ko } from "@blocknote/core/locales";
import {
  BasicTextStyleButton,
  BlockTypeSelect,
  CreateLinkButton,
  DragHandleMenu,
  FormattingToolbar,
  FormattingToolbarController,
  NestBlockButton,
  RemoveBlockItem,
  SideMenu,
  SideMenuController,
  SuggestionMenuController,
  UnnestBlockButton,
  getDefaultReactSlashMenuItems,
  useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import { useTheme } from "next-themes";
import { useImperativeHandle, type Ref } from "react";

import { isSafeHref } from "../editor-document/schema";
import {
  journalEditorSchema,
  type JournalEditor as JournalEditorInstance,
  type JournalEditorPartialBlock,
} from "./editor-schema";

/** 슬래시 메뉴에 보일 항목. 스키마에 없는 블록 외에 이모지 같은 기본 항목도 뺀다. */
const SLASH_MENU_KEYS = [
  "paragraph",
  "heading",
  "heading_2",
  "heading_3",
  "bullet_list",
  "numbered_list",
  "check_list",
  "quote",
  "code_block",
  "divider",
] as const;

// React 슬래시 항목 타입에는 key가 없어 사전의 제목으로 고른다.
const SLASH_MENU_TITLES = new Set(
  SLASH_MENU_KEYS.map((key) => ko.slash_menu[key].title),
);

function JournalDragHandleMenu() {
  return (
    <DragHandleMenu>
      <RemoveBlockItem>{ko.drag_handle.delete_menuitem}</RemoveBlockItem>
    </DragHandleMenu>
  );
}

function JournalSideMenu() {
  return <SideMenu dragHandleMenu={JournalDragHandleMenu} />;
}

/** 글자색·정렬·파일 버튼을 뺀 서식 도구 모음. */
function JournalFormattingToolbar() {
  return (
    <FormattingToolbar>
      <BlockTypeSelect />
      <BasicTextStyleButton basicTextStyle="bold" />
      <BasicTextStyleButton basicTextStyle="italic" />
      <BasicTextStyleButton basicTextStyle="underline" />
      <BasicTextStyleButton basicTextStyle="strike" />
      <BasicTextStyleButton basicTextStyle="code" />
      <NestBlockButton />
      <UnnestBlockButton />
      <CreateLinkButton />
    </FormattingToolbar>
  );
}

const DICTIONARY = {
  ...ko,
  placeholders: {
    ...ko.placeholders,
    emptyDocument: "배운 내용, 헷갈린 점, 다음에 볼 것을 적어 보세요.",
  },
};

type JournalEditorProps = {
  initialContent?: JournalEditorPartialBlock[];
  onChange?: (editor: JournalEditorInstance) => void;
  /** 편집 영역의 접근성 이름이 될 요소 id */
  labelledBy?: string;
  /** 바깥에서 포커스를 옮길 때 쓰는 에디터 인스턴스 */
  editorRef?: Ref<JournalEditorInstance>;
};

/** 학습 기록 본문 에디터(TECH_SPEC §4). 브라우저에서만 그린다. */
export function JournalEditor({
  initialContent,
  onChange,
  labelledBy,
  editorRef,
}: JournalEditorProps) {
  const editor = useCreateBlockNote({
    schema: journalEditorSchema,
    dictionary: DICTIONARY,
    initialContent,
    domAttributes: labelledBy
      ? { editor: { "aria-labelledby": labelledBy } }
      : undefined,
    // 저장 문서 검증과 같은 기준으로, 위험한 주소는 링크로 만들지 않는다.
    links: { isValidLink: isSafeHref },
  });
  const { resolvedTheme } = useTheme();
  useImperativeHandle(editorRef, () => editor, [editor]);

  return (
    <BlockNoteView
      editor={editor}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      className="journal-editor"
      formattingToolbar={false}
      sideMenu={false}
      slashMenu={false}
      emojiPicker={false}
      onChange={onChange}
    >
      <FormattingToolbarController
        formattingToolbar={JournalFormattingToolbar}
      />
      <SideMenuController sideMenu={JournalSideMenu} />
      <SuggestionMenuController
        triggerCharacter="/"
        getItems={async (query) =>
          filterSuggestionItems(
            getDefaultReactSlashMenuItems(editor).filter((item) =>
              SLASH_MENU_TITLES.has(item.title),
            ),
            query,
          )
        }
      />
    </BlockNoteView>
  );
}
