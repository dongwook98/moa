"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { cn } from "@/lib/utils";
import type { JournalListQuery } from "@/lib/validations/journal";
import type { JournalSummary } from "@/server/services/journal-view";

import { JournalCard } from "./journal-card";
import { FilterChips, JournalFilters } from "./journal-filters";
import { clearFilters, hasFilters, listHref } from "./list-params";
import { fetchJournalList, journalKeys } from "./queries";
import { useListParams } from "./use-list-params";

/** 필터·검색·정렬·페이지는 URL이 원천이다(TECH_SPEC §6, D22). */
export function JournalList() {
  const { params, navigate, setFilters } = useListParams();
  const query = useJournalListQuery(params);
  const onClear = () => navigate(clearFilters(params));
  const items = query.data?.items ?? [];
  // 기록이 하나도 없으면 필터 대신 첫 기록 쓰기만 보여 준다.
  const noJournalsYet = query.data?.total === 0 && !hasFilters(params);

  return (
    <div className="flex flex-col gap-4">
      {noJournalsYet ? null : (
        <>
          <JournalFilters params={params} setFilters={setFilters} />
          <FilterChips
            params={params}
            setFilters={setFilters}
            onClear={onClear}
            {...filterNames(params, items)}
          />
        </>
      )}
      <JournalResults query={query} params={params} onClear={onClear} />
    </div>
  );
}

function useJournalListQuery(params: JournalListQuery) {
  return useQuery({
    queryKey: journalKeys.list(params),
    queryFn: () => fetchJournalList(params),
    // 조건을 바꾸는 동안 이전 결과를 흐리게 보여 준다.
    placeholderData: keepPreviousData,
  });
}

/**
 * 칩에 보일 분야·태그 이름. 분야·태그 목록 API(TASK-006)가 붙기 전까지는
 * 걸러진 결과에서 찾는다. 결과가 없으면 칩은 일반 문구를 쓴다.
 */
function filterNames(params: JournalListQuery, items: JournalSummary[]) {
  return {
    categoryName: items.find((item) => item.category?.id === params.categoryId)
      ?.category?.name,
    tagName: items
      .flatMap((item) => item.tags)
      .find((tag) => tag.id === params.tagId)?.name,
  };
}

function JournalResults({
  query,
  params,
  onClear,
}: {
  query: ReturnType<typeof useJournalListQuery>;
  params: JournalListQuery;
  onClear: () => void;
}) {
  const { data, isPending, isError, refetch, isPlaceholderData } = query;

  if (isPending) return <JournalListSkeleton />;
  if (isError) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl bg-surface-soft p-6">
        <p className="text-text">기록을 불러오지 못했어요.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className={buttonVariants({ variant: "secondary" })}
        >
          다시 시도
        </button>
      </div>
    );
  }

  if (data.total === 0) {
    return hasFilters(params) ? (
      <NoMatchingJournals onClear={onClear} />
    ) : (
      <EmptyJournals />
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-6 transition-opacity",
        isPlaceholderData && "opacity-60",
      )}
    >
      {data.items.length === 0 ? (
        <p className="rounded-xl bg-surface-soft p-6 text-text-muted">
          이 페이지에는 기록이 없어요.{" "}
          <Link
            href={listHref({ ...params, page: 1 })}
            className="text-link underline"
          >
            첫 페이지로
          </Link>
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.items.map((journal) => (
            <li key={journal.id}>
              <JournalCard journal={journal} />
            </li>
          ))}
        </ul>
      )}
      <Pagination
        params={params}
        page={data.page}
        totalPages={data.totalPages}
      />
    </div>
  );
}

/** 데스크톱은 페이지 번호, 모바일은 [이전] 1/5 [다음] (SCREENS §4). 현재 필터를 유지한다. */
function Pagination({
  params,
  page,
  totalPages,
}: {
  params: JournalListQuery;
  page: number;
  totalPages: number;
}) {
  const pageHref = (n: number) => listHref({ ...params, page: n });
  if (totalPages <= 1) return null;
  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  const arrow = (
    target: number | null,
    label: string,
    icon: React.ReactNode,
  ) =>
    target === null ? (
      <span
        aria-disabled
        className={cn(buttonVariants({ variant: "ghost" }), "opacity-40")}
      >
        {icon}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </span>
    ) : (
      <Link
        href={pageHref(target)}
        className={buttonVariants({ variant: "ghost" })}
      >
        {icon}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </Link>
    );

  return (
    <nav aria-label="페이지" className="flex items-center justify-center gap-1">
      {arrow(prev, "이전", <ChevronLeft />)}
      <span className="px-3 text-[15px] text-text-muted tabular-nums sm:hidden">
        {page} / {totalPages}
      </span>
      <ol className="hidden items-center gap-1 sm:flex">
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <Link
              href={pageHref(n)}
              aria-current={n === page ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "w-11 tabular-nums",
                n === page && "bg-selected text-text",
              )}
            >
              {n}
            </Link>
          </li>
        ))}
      </ol>
      {arrow(next, "다음", <ChevronRight />)}
    </nav>
  );
}

/** 필터 결과가 없을 때. 모아 없이 문구 + 필터 초기화(SCREENS §4) */
function NoMatchingJournals({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-surface-soft px-6 py-12 text-center">
      <p className="text-[15px] text-text">조건에 맞는 기록이 없어요</p>
      <button
        type="button"
        onClick={onClear}
        className={buttonVariants({ variant: "outline" })}
      >
        필터 초기화
      </button>
    </div>
  );
}

/** 기록이 하나도 없을 때. 모아(공부하기) + 첫 기록 쓰기(DESIGN §6.1) */
function EmptyJournals() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-surface-soft px-6 py-12 text-center">
      <Mascot expression="studying" size="lg" preload />
      <div className="flex flex-col gap-1">
        <p className="text-[17px] font-semibold text-text">
          아직 모은 기록이 없어요
        </p>
        <p className="text-[15px] text-text-muted">
          오늘 배운 것 하나부터 함께 모아 볼까요?
        </p>
      </div>
      <Link href="/journal/new" className={buttonVariants()}>
        첫 기록 쓰기
      </Link>
    </div>
  );
}

export function JournalListSkeleton() {
  return (
    <ul aria-busy className="flex flex-col gap-3">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-32 animate-pulse rounded-xl bg-surface-soft" />
      ))}
    </ul>
  );
}
