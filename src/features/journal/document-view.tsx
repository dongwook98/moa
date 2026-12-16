import { Check } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { parseEditorDocument } from "./editor-document/adapter";
import type {
  EditorBlock,
  EditorInline,
  EditorText,
} from "./editor-document/schema";

/**
 * 읽기 전용 본문(SCREENS §6). 검증을 통과한 블록만 JSX로 그린다.
 * HTML 문자열을 만들지 않으므로 본문의 글자는 항상 글자로만 보인다.
 */
export function DocumentView({ content }: { content: unknown }) {
  const doc = parseEditorDocument(content);
  if (!doc) {
    return <p className="text-text-muted">본문을 표시할 수 없어요.</p>;
  }
  if (doc.blocks.length === 0) {
    return <p className="text-text-muted">본문이 없어요.</p>;
  }
  return (
    <div className="max-w-narrow text-editor break-words whitespace-pre-wrap text-text">
      {renderBlocks(doc.blocks)}
    </div>
  );
}

type ListType = "bulletListItem" | "numberedListItem" | "checkListItem";
type ListItem = Extract<EditorBlock, { type: ListType }>;
type Group = { list: ListType; items: ListItem[] } | { block: EditorBlock };

function isListItem(block: EditorBlock): block is ListItem {
  return (
    block.type === "bulletListItem" ||
    block.type === "numberedListItem" ||
    block.type === "checkListItem"
  );
}

/** 이어지는 같은 종류의 목록 항목을 하나의 목록으로 묶는다. */
function groupBlocks(blocks: EditorBlock[]): Group[] {
  const groups: Group[] = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (!isListItem(block)) groups.push({ block });
    else if (last && "list" in last && last.list === block.type) {
      last.items.push(block);
    } else groups.push({ list: block.type, items: [block] });
  }
  return groups;
}

function renderBlocks(blocks: EditorBlock[]): ReactNode {
  return groupBlocks(blocks).map((group) =>
    "list" in group
      ? renderList(group.list, group.items)
      : renderBlock(group.block),
  );
}

function renderList(list: ListType, items: ListItem[]): ReactNode {
  const key = items[0].id;
  const children = items.map((item) => (
    <li
      key={item.id}
      className={list === "checkListItem" ? "flex flex-wrap gap-2" : undefined}
    >
      {item.type === "checkListItem" && (
        // 바꿀 수 없는 체크 표시. disabled 입력은 흐리게 보여 읽기 어렵다.
        // 한 줄 높이(h-lh) 안에서 가운데에 두어 첫 줄 글자와 맞춘다.
        <span className="flex h-lh shrink-0 items-center">
          <span
            role="checkbox"
            aria-checked={item.props.checked}
            aria-readonly
            aria-label={item.props.checked ? "완료" : "미완료"}
            className={cn(
              "inline-flex size-4 items-center justify-center rounded-xs border",
              item.props.checked
                ? "border-action bg-action text-action-fg"
                : "border-text-subtle",
            )}
          >
            {item.props.checked && <Check aria-hidden className="size-3" />}
          </span>
        </span>
      )}
      <span
        className={cn(
          list === "checkListItem" && "flex-1",
          item.type === "checkListItem" &&
            item.props.checked &&
            "text-text-muted line-through",
        )}
      >
        {renderInline(item.content)}
      </span>
      {item.children.length > 0 && (
        <div className="basis-full">{renderBlocks(item.children)}</div>
      )}
    </li>
  ));
  if (list === "numberedListItem") {
    const first = items[0];
    const start =
      first.type === "numberedListItem" ? first.props.start : undefined;
    return (
      <ol key={key} start={start} className="list-decimal pl-6">
        {children}
      </ol>
    );
  }
  return (
    <ul
      key={key}
      className={list === "checkListItem" ? "list-none" : "list-disc pl-6"}
    >
      {children}
    </ul>
  );
}

const HEADING_CLASS = {
  1: "mt-6 text-section font-semibold",
  2: "mt-5 text-card-title font-semibold",
  3: "mt-4 text-body font-semibold",
} as const;

function renderBlock(block: EditorBlock): ReactNode {
  const nested = block.children.length > 0 && (
    <div className="pl-6">{renderBlocks(block.children)}</div>
  );
  switch (block.type) {
    case "heading": {
      // 페이지 제목이 h1이므로 본문 제목은 한 단계 내린다.
      const Tag = (["h2", "h3", "h4"] as const)[block.props.level - 1];
      return (
        <div key={block.id}>
          <Tag className={HEADING_CLASS[block.props.level]}>
            {renderInline(block.content)}
          </Tag>
          {nested}
        </div>
      );
    }
    case "quote":
      return (
        <div key={block.id}>
          <blockquote className="border-l-4 border-line pl-4 text-text-muted">
            {renderInline(block.content)}
          </blockquote>
          {nested}
        </div>
      );
    case "codeBlock":
      return (
        <div key={block.id}>
          <pre className="my-2 overflow-x-auto rounded-sm bg-surface-soft p-4 font-mono text-body">
            <code>{block.content.map((item) => item.text).join("")}</code>
          </pre>
          {nested}
        </div>
      );
    case "divider":
      return (
        <div key={block.id}>
          <hr className="my-4 border-line" />
          {nested}
        </div>
      );
    default:
      // paragraph. 목록 항목은 renderList가 그린다.
      return (
        <div key={block.id}>
          <p>
            {"content" in block && block.content.length > 0 ? (
              renderInline(block.content)
            ) : (
              <br />
            )}
          </p>
          {nested}
        </div>
      );
  }
}

function renderInline(content: EditorInline[]): ReactNode {
  return content.map((item, index) =>
    item.type === "link" ? (
      <a
        key={index}
        href={item.href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="text-link underline underline-offset-2"
      >
        {item.content.map(renderText)}
      </a>
    ) : (
      renderText(item, index)
    ),
  );
}

function renderText(item: EditorText, index: number): ReactNode {
  let node: ReactNode = item.text;
  if (item.styles.code) {
    node = (
      <code className="rounded-sm bg-surface-soft px-1 font-mono text-[0.9em]">
        {node}
      </code>
    );
  }
  if (item.styles.strike) node = <s>{node}</s>;
  if (item.styles.underline) node = <u>{node}</u>;
  if (item.styles.italic) node = <em>{node}</em>;
  if (item.styles.bold) node = <strong>{node}</strong>;
  return <Fragment key={index}>{node}</Fragment>;
}
