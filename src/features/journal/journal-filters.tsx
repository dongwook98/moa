"use client";

import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useEffectEvent, useId, useState } from "react";

import { Field } from "@/components/form/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { categoryQueries } from "@/features/category/queries";
import { TagCombobox } from "@/features/tag/tag-combobox";
import { cn } from "@/lib/utils";
import type { JournalListQuery } from "@/lib/validations/journal";

import { formatMonthDay } from "./format";
import { hasFilters } from "./list-params";
import type { SetFilters } from "./use-list-params";

const SEARCH_DEBOUNCE_MS = 300;

const SORT_LABELS: Record<JournalListQuery["sort"], string> = {
  studyDate: "학습일순",
  updatedAt: "최근 수정순",
};

type FilterProps = { params: JournalListQuery; setFilters: SetFilters };

/**
 * SCREENS §4 필터 바. 데스크톱은 검색·정렬·기간을 펼쳐 두고,
 * 모바일은 검색 + [필터] 버튼 → 하단 시트. 분야·태그는 단일 선택이다.
 */
export function JournalFilters({ params, setFilters }: FilterProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2 sm:gap-3">
        <SearchField
          q={params.q}
          onSearch={(q) => setFilters({ q }, { replace: true })}
        />
        <div className="hidden w-40 shrink-0 sm:block">
          <SortField params={params} setFilters={setFilters} />
        </div>
        <MobileFilterSheet params={params} setFilters={setFilters} />
      </div>
      <div className="hidden grid-cols-2 gap-3 sm:grid lg:grid-cols-4">
        <DateRangeFields params={params} setFilters={setFilters} />
        <CategoryField params={params} setFilters={setFilters} />
        <TagField setFilters={setFilters} />
      </div>
    </div>
  );
}

/** 입력이 멈추고 300ms 뒤 ?q=에 반영한다(TECH_SPEC §6.1). */
function SearchField({
  q,
  onSearch,
}: {
  q: string | undefined;
  onSearch: (q: string | undefined) => void;
}) {
  const id = useId();
  const [value, setValue] = useState(q ?? "");
  // 칩 해제·뒤로 가기처럼 URL이 밖에서 바뀌면 입력값을 맞춘다. 입력 중인 값은 덮지 않는다.
  const [syncedQ, setSyncedQ] = useState(q);
  if (q !== syncedQ) {
    setSyncedQ(q);
    if ((value.trim() || undefined) !== q) setValue(q ?? "");
  }

  const search = useEffectEvent(onSearch);
  useEffect(() => {
    const next = value.trim() || undefined;
    if (next === q) return;
    const timer = setTimeout(() => search(next), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, q]);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <Label htmlFor={id}>제목·본문 검색</Label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-text-subtle"
        />
        <Input
          id={id}
          type="search"
          value={value}
          maxLength={100}
          onChange={(event) => setValue(event.target.value)}
          className="pl-10"
        />
      </div>
    </div>
  );
}

function SortField({ params, setFilters }: FilterProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>정렬</Label>
      <select
        id={id}
        value={params.sort}
        onChange={(event) =>
          setFilters({ sort: event.target.value as JournalListQuery["sort"] })
        }
        className="h-12 w-full rounded-lg border border-input bg-paper px-3 text-body text-text outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
      >
        {Object.entries(SORT_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** 분야 단일 선택. "미분류"는 categoryId=none(docs/API.md §4). */
function CategoryField({ params, setFilters }: FilterProps) {
  const id = useId();
  const { data } = useQuery(categoryQueries.list());
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>분야</Label>
      <select
        id={id}
        value={params.categoryId ?? ""}
        onChange={(event) =>
          setFilters({ categoryId: event.target.value || undefined })
        }
        className="h-12 w-full rounded-lg border border-input bg-paper px-3 text-body text-text outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">전체</option>
        <option value="none">미분류</option>
        {(data ?? []).map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** 태그 단일 선택. 입력하면 자동완성 목록에서 고르고, 고른 태그는 칩으로 보인다. */
function TagField({ setFilters }: Pick<FilterProps, "setFilters">) {
  const id = useId();
  const [draft, setDraft] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>태그</Label>
      <TagCombobox
        id={id}
        value={draft}
        onValueChange={setDraft}
        onPick={(tag) => {
          setDraft("");
          setFilters({ tagId: tag.id });
        }}
        placeholder="태그 검색"
        maxLength={50}
      />
    </div>
  );
}

/** 시작일이 종료일보다 늦어지지 않도록 반대쪽 날짜를 함께 옮긴다(API는 from > to를 400으로 거부). */
function DateRangeFields({ params, setFilters }: FilterProps) {
  const { from, to } = params;
  return (
    <>
      <Field
        label="시작일"
        type="date"
        value={from ?? ""}
        max={to}
        onChange={(event) => {
          const next = event.target.value || undefined;
          setFilters({
            from: next,
            ...(next && to && next > to && { to: next }),
          });
        }}
      />
      <Field
        label="종료일"
        type="date"
        value={to ?? ""}
        min={from}
        onChange={(event) => {
          const next = event.target.value || undefined;
          setFilters({
            to: next,
            ...(next && from && next < from && { from: next }),
          });
        }}
      />
    </>
  );
}

function MobileFilterSheet({ params, setFilters }: FilterProps) {
  const count =
    (params.from || params.to ? 1 : 0) +
    (params.categoryId ? 1 : 0) +
    (params.tagId ? 1 : 0) +
    (params.sort !== "studyDate" ? 1 : 0);
  return (
    <Sheet>
      <SheetTrigger
        aria-label={count > 0 ? `필터, ${count}개 적용됨` : undefined}
        render={
          <Button variant="secondary" className="h-12 shrink-0 sm:hidden" />
        }
      >
        <SlidersHorizontal aria-hidden />
        필터
        {count > 0 ? (
          <span
            aria-hidden
            className="ml-1 inline-flex size-5 items-center justify-center rounded-full bg-action text-micro text-action-fg tabular-nums"
          >
            {count}
          </span>
        ) : null}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl bg-paper pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="px-5 pt-5">
          <SheetTitle className="text-card-title font-semibold text-text">
            필터
          </SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-5">
          <DateRangeFields params={params} setFilters={setFilters} />
          <CategoryField params={params} setFilters={setFilters} />
          <TagField setFilters={setFilters} />
          <SortField params={params} setFilters={setFilters} />
        </div>
        <SheetFooter className="px-5 pb-5">
          <SheetClose render={<Button className="w-full" />}>
            결과 보기
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** 적용된 필터 칩. 하나씩 해제하거나 한 번에 초기화한다(SCREENS §4). */
export function FilterChips({
  params,
  setFilters,
  onClear,
  categoryName,
  tagName,
}: FilterProps & {
  onClear: () => void;
  categoryName: string | undefined;
  tagName: string | undefined;
}) {
  if (!hasFilters(params)) return null;
  const { q, from, to, categoryId, tagId } = params;
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (q) {
    chips.push({
      key: "q",
      label: `"${q}"`,
      clear: () => setFilters({ q: undefined }),
    });
  }
  if (from || to) {
    chips.push({
      key: "date",
      label: dateRangeLabel(from, to),
      clear: () => setFilters({ from: undefined, to: undefined }),
    });
  }
  if (categoryId) {
    chips.push({
      key: "category",
      label: categoryId === "none" ? "미분류" : (categoryName ?? "선택한 분야"),
      clear: () => setFilters({ categoryId: undefined }),
    });
  }
  if (tagId) {
    chips.push({
      key: "tag",
      label: `#${tagName ?? "선택한 태그"}`,
      clear: () => setFilters({ tagId: undefined }),
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label="적용된 필터" className="contents">
        {chips.map((chip) => (
          <li key={chip.key}>
            <button
              type="button"
              onClick={chip.clear}
              className={cn(
                "inline-flex h-8 max-w-full items-center gap-1 rounded-full bg-surface-soft pr-2 pl-3 text-caption text-text outline-none hover:bg-selected focus-visible:ring-2 focus-visible:ring-ring",
                "touch-target",
              )}
            >
              <span className="truncate">{chip.label}</span>
              <X aria-hidden className="size-3.5 shrink-0 text-text-muted" />
              <span className="sr-only">필터 해제</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onClear}
        className={cn(
          buttonVariants({ variant: "ghost" }),
          "h-8 px-2 text-caption text-text-muted",
          "touch-target",
        )}
      >
        필터 초기화
      </button>
    </div>
  );
}

function dateRangeLabel(from: string | undefined, to: string | undefined) {
  if (from && to) {
    return from === to
      ? formatMonthDay(from)
      : `${formatMonthDay(from)} ~ ${formatMonthDay(to)}`;
  }
  if (from) return `${formatMonthDay(from)}부터`;
  return to ? `${formatMonthDay(to)}까지` : "";
}
