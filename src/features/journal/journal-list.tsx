"use client";

import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { ParamLink } from "@/components/ui/param-link";
import { Pagination } from "@/components/ui/pagination";
import { QueryBoundary } from "@/components/ui/query-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryQueries } from "@/features/category/queries";
import type { JournalListQuery } from "@/lib/validations/journal";

import { JournalCard } from "./journal-card";
import { FilterChips, JournalFilters } from "./journal-filters";
import { clearFilters, hasFilters, listHref } from "./list-params";
import { journalQueries } from "./queries";
import { useListParams } from "./use-list-params";

/** 필터·검색·정렬·페이지는 URL이 원천이다(TECH_SPEC §6, D22). */
export function JournalList() {
  const { params, navigate, setFilters } = useListParams();
  const { data: categories } = useQuery(categoryQueries.list());
  const tagName = useTagName(params);
  const onClear = () => navigate(clearFilters(params));

  return (
    <div className="flex flex-col gap-4">
      <JournalFilters params={params} setFilters={setFilters} />
      <FilterChips
        params={params}
        setFilters={setFilters}
        onClear={onClear}
        categoryName={
          categories?.find((category) => category.id === params.categoryId)
            ?.name
        }
        tagName={tagName}
      />
      <QueryBoundary key={listHref(params)} fallback={<JournalListSkeleton />}>
        <JournalResults params={params} onClear={onClear} />
      </QueryBoundary>
    </div>
  );
}

/**
 * 칩에 보일 태그 이름. 걸러진 결과에서 찾고, 다음 페이지를 불러오는 동안 칩이
 * 일반 문구로 깜박이지 않도록 마지막으로 찾은 이름을 기억한다.
 * 같은 조회를 곁눈질로 읽을 뿐 로딩·오류로 갈라지지 않는다. 실패하면 일반 문구가 보인다.
 */
function useTagName(params: JournalListQuery) {
  const { data } = useQuery(journalQueries.list(params));
  const [remembered, setRemembered] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const found = data?.items
    .flatMap((item) => item.tags)
    .find((tag) => tag.id === params.tagId);
  if (
    found &&
    (found.id !== remembered?.id || found.name !== remembered.name)
  ) {
    setRemembered({ id: found.id, name: found.name });
  }
  const current = found ?? remembered;
  return current && current.id === params.tagId ? current.name : undefined;
}

function JournalResults({
  params,
  onClear,
}: {
  params: JournalListQuery;
  onClear: () => void;
}) {
  const { data } = useSuspenseQuery(journalQueries.list(params));

  if (data.total === 0) {
    return hasFilters(params) ? (
      <NoMatchingJournals onClear={onClear} />
    ) : (
      <EmptyJournals />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {data.items.length === 0 ? (
        <Notice as="p" className="text-text-muted">
          이 페이지에는 기록이 없어요.{" "}
          <ParamLink
            href={listHref({ ...params, page: 1 })}
            className="text-link underline"
          >
            첫 페이지로
          </ParamLink>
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
