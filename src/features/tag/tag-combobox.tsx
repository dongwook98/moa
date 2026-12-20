"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  useId,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
} from "react";

import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { cn } from "@/lib/utils";
import type { TagRef } from "@/server/services/journal-view";

import { tagQueries } from "./queries";

const SUGGEST_DEBOUNCE_MS = 300;

type TagComboboxProps = Omit<
  ComponentProps<typeof Input>,
  "value" | "onChange" | "role"
> & {
  value: string;
  onValueChange: (value: string) => void;
  /** 추천 목록에서 태그를 골랐을 때 */
  onPick: (tag: TagRef) => void;
  /** 이미 고른 태그 이름. 추천에서 뺀다. */
  exclude?: string[];
};

/**
 * 태그 입력 + 자동완성(WAI-ARIA combobox/listbox). 입력이 멈추고 300ms 뒤에
 * GET /api/tags?q=로 앞부분이 같은 내 태그를 불러온다.
 * ↑↓로 고르고 Enter로 선택, Esc로 닫는다. 고른 항목이 없을 때의 Enter·쉼표는 부모의 onKeyDown이 처리한다.
 */
export function TagCombobox({
  value,
  onValueChange,
  onPick,
  exclude = [],
  onKeyDown,
  onFocus,
  onBlur,
  ...inputProps
}: TagComboboxProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounced = useDebouncedValue(value.trim(), SUGGEST_DEBOUNCE_MS);
  const { data } = useQuery({
    ...tagQueries.search(debounced),
    enabled: open,
    placeholderData: keepPreviousData,
  });

  const excluded = new Set(exclude.map((name) => name.trim().toLowerCase()));
  const options = (data ?? []).filter(
    (tag) => !excluded.has(tag.name.trim().toLowerCase()),
  );
  const expanded = open && options.length > 0;
  const active = activeIndex < options.length ? activeIndex : -1;

  function choose(tag: TagRef) {
    setOpen(false);
    setActiveIndex(-1);
    onPick(tag);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // 한글 조합 중에는 키가 글자 확정에 쓰이므로 건드리지 않는다.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (options.length > 0) {
        event.preventDefault();
        setOpen(true);
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex(
          active === -1
            ? step === 1
              ? 0
              : options.length - 1
            : (active + step + options.length) % options.length,
        );
      }
      return;
    }
    if (expanded) {
      const picked = options[active];
      if (event.key === "Enter" && picked) {
        event.preventDefault();
        choose(picked);
        return;
      }
      if (event.key === "Escape") {
        // 시트·다이얼로그까지 닫히지 않도록 목록만 닫는다.
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setActiveIndex(-1);
        return;
      }
    }
    onKeyDown?.(event);
  }

  return (
    <div className="relative">
      <Input
        {...inputProps}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={
          expanded && active >= 0 ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        value={value}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          onValueChange(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        onFocus={(event: FocusEvent<HTMLInputElement>) => {
          setOpen(true);
          onFocus?.(event);
        }}
        onBlur={(event: FocusEvent<HTMLInputElement>) => {
          setOpen(false);
          setActiveIndex(-1);
          onBlur?.(event);
        }}
      />
      {expanded ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="추천 목록"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-lg bg-popover py-1 shadow-[var(--shadow-raised)] ring-1 ring-border"
        >
          {options.map((tag, index) => (
            <li
              key={tag.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // 마우스·터치로 누를 때 입력창이 포커스를 잃으면 목록이 닫히고 blur 처리가 먼저 돈다.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(tag)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center px-4 text-body text-text",
                index === active ? "bg-selected" : "hover:bg-surface-soft",
              )}
            >
              #{tag.name}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
