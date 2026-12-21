"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryQueries } from "@/features/category/queries";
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
  const { data: categories } = useQuery(categoryQueries.list());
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
            {...filterNames(params, items, categories)}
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
 * 칩에 보일 분야·태그 이름. 분야는 분야 목록에서, 태그는 걸러진 결과에서 찾는다.
 * 찾지 못하면 칩은 일반 문구를 쓴다.
 */
function filterNames(
  params: JournalListQuery,
  items: JournalSummary[],
  categories: { id: string; name: string }[] | undefined,
) {
  return {
    categoryName: categories?.find(
      (category) => category.id === params.categoryId,
    )?.name,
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
      <Notice className="flex flex-col items-start gap-3">
        <p className="text-text">기록을 불러오지 못했어요.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className={buttonVariants({ variant: "secondary" })}
        >
          다시 시도
        </button>
      </Notice>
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
        <Notice as="p" className="text-text-muted">
          이 페이지에는 기록이 없어요.{" "}
          <Link
            href={listHref({ ...params, page: 1 })}
            className="text-link underline"
          >
            첫 페이지로
          </Link>
        </Notice>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.items.map((journal) => (
            <li key={journal.id}>
              <JournalCard
                journal={journal}
                snippet={journal.snippet}
                query={params.q}
              />
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        pageHref={(n) => listHref({ ...params, page: n })}
      />
    </div>
  );
}

/** 필터 결과가 없을 때. 모아 없이 문구 + 필터 초기화(SCREENS §4) */
function NoMatchingJournals({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      title="조건에 맞는 기록이 없어요"
      action={
        <button
          type="button"
          onClick={onClear}
          className={buttonVariants({ variant: "outline" })}
        >
          필터 초기화
        </button>
      }
    />
  );
}

/** 기록이 하나도 없을 때. 모아(공부하기) + 첫 기록 쓰기(DESIGN §6.1) */
function EmptyJournals() {
  return (
    <EmptyState
      mascot={<Mascot expression="studying" size="lg" preload />}
      title="아직 모은 기록이 없어요"
      description="오늘 배운 것 하나부터 함께 모아 볼까요?"
      action={
        <Link href="/journal/new" className={buttonVariants()}>
          첫 기록 쓰기
        </Link>
      }
    />
  );
}

export function JournalListSkeleton() {
  return (
    <ul aria-busy className="flex flex-col gap-3">
      {[0, 1, 2].map((i) => (
        <li key={i}>
          <Skeleton className="h-32 rounded-xl" />
        </li>
      ))}
    </ul>
  );
}
