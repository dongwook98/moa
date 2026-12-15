"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Mascot } from "@/components/mascot/mascot";
import { Button, buttonVariants } from "@/components/ui/button";
import { APP_TIMEZONE, todayInTimeZone } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  reviewListQuerySchema,
  type ReviewListQuery,
  type ReviewTab,
} from "@/lib/validations/review";
import type { JournalSummary } from "@/server/services/journal-view";
import type { DoneReviewItem } from "@/server/services/review-service";

import {
  formatReviewedAt,
  formatStudyDate,
  UNDERSTANDING_LABELS,
} from "../journal/format";
import {
  CategoryLabel,
  ReviewChip,
  UnderstandingDots,
} from "../journal/journal-parts";
import { groupUpcomingByWeek } from "./format";
import { fetchReviews, reviewKeys, type ReviewListData } from "./queries";
import { ReviewSheet } from "./review-sheet";

const TABS: { tab: ReviewTab; label: string }[] = [
  { tab: "today", label: "오늘" },
  { tab: "upcoming", label: "예정" },
  { tab: "done", label: "완료" },
];

/** URL의 tab·page가 원천이다. 잘못된 값은 기본값으로 본다. */
function useReviewParams(): ReviewListQuery {
  const searchParams = useSearchParams();
  const parsed = reviewListQuerySchema.safeParse({
    tab: searchParams.get("tab") ?? undefined,
    page: searchParams.get("page") ?? undefined,
  });
  return parsed.success ? parsed.data : { tab: "today", page: 1 };
}

function reviewHref(tab: ReviewTab, page = 1) {
  const params = new URLSearchParams();
  if (tab !== "today") params.set("tab", tab);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/review?${query}` : "/review";
}

function useReviewList<T extends ReviewTab>(tab: T, page: number) {
  return useQuery({
    queryKey: reviewKeys.list(tab, page),
    queryFn: () => fetchReviews(tab, page),
    placeholderData: keepPreviousData,
  });
}

/** SCREENS §8 복습: 오늘 / 예정 / 완료 탭 */
export function ReviewList() {
  const { tab, page } = useReviewParams();
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="복습 탭">
        <ul className="flex gap-1 rounded-lg bg-surface-soft p-1">
          {TABS.map((item) => (
            <li key={item.tab} className="flex-1">
              <Link
                href={reviewHref(item.tab)}
                aria-current={item.tab === tab ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center justify-center rounded-sm text-[15px] text-text-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  item.tab === tab &&
                    "bg-paper font-semibold text-text shadow-card",
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {tab === "today" ? (
        <TodayTab />
      ) : tab === "upcoming" ? (
        <UpcomingTab page={page} />
      ) : (
        <DoneTab page={page} />
      )}
    </div>
  );
}

function TodayTab() {
  const { data, isPending, isError, refetch } = useReviewList("today", 1);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  // 시트를 여는 순간의 목록으로 [다음 기록 복습] 순서를 정한다.
  const [queue, setQueue] = useState<string[]>([]);

  if (isPending) return <ListSkeleton />;
  if (isError) return <LoadError onRetry={() => refetch()} />;

  function start(id: string) {
    setQueue(data?.items.map((item) => item.id) ?? []);
    setReviewingId(id);
  }

  return (
    <>
      {data.items.length === 0 ? (
        <TodayEmpty
          nextUpcomingDate={data.nextUpcomingDate}
          // 시트의 축하 모아와 겹치지 않게 한 화면에 하나만 둔다(DESIGN §6.3).
          showMascot={reviewingId === null}
        />
      ) : (
        <section className="flex flex-col gap-3">
          <p className="text-[15px] text-text-muted">
            {data.overdueCount > 0 ? (
              <>
                <span className="font-semibold text-warning">
                  지연 {data.overdueCount}
                </span>
                <span aria-hidden> · </span>
              </>
            ) : null}
            오늘 {data.todayCount}
          </p>
          <ul className="flex flex-col gap-3">
            {data.items.map((journal) => (
              <li key={journal.id}>
                <ReviewItemCard
                  journal={journal}
                  onReview={() => start(journal.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <ReviewSheet
        journalId={reviewingId}
        queue={queue}
        onClose={() => setReviewingId(null)}
      />
    </>
  );
}

function TodayEmpty({
  nextUpcomingDate,
  showMascot,
}: {
  nextUpcomingDate: ReviewListData["today"]["nextUpcomingDate"];
  showMascot: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-surface-soft px-6 py-12 text-center">
      {showMascot ? <Mascot expression="resting" size="lg" preload /> : null}
      <div className="flex flex-col gap-1">
        <p className="text-[17px] font-semibold text-text">
          오늘은 복습할 기록이 없어요
        </p>
        <p className="text-[15px] text-text-muted">
          {nextUpcomingDate
            ? `다음 복습은 ${formatStudyDate(nextUpcomingDate)}이에요.`
            : "예정된 복습도 없어요. 기록을 남기면 복습 일정을 함께 정할 수 있어요."}
        </p>
      </div>
      {nextUpcomingDate ? (
        <Link
          href={reviewHref("upcoming")}
          className={buttonVariants({ variant: "secondary" })}
        >
          예정 보기
        </Link>
      ) : (
        <Link href="/journal/new" className={buttonVariants()}>
          새 기록 쓰기
        </Link>
      )}
    </div>
  );
}

function UpcomingTab({ page }: { page: number }) {
  const { data, isPending, isError, refetch, isPlaceholderData } =
    useReviewList("upcoming", page);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [today] = useState(() => todayInTimeZone(APP_TIMEZONE));

  if (isPending) return <ListSkeleton />;
  if (isError) return <LoadError onRetry={() => refetch()} />;
  if (data.total === 0) {
    return <EmptyText>예정된 복습이 없어요.</EmptyText>;
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-6 transition-opacity",
        isPlaceholderData && "opacity-60",
      )}
    >
      {groupUpcomingByWeek(data.items, today).map((group) => (
        <section key={group.label} className="flex flex-col gap-3">
          <h2 className="text-[15px] font-semibold text-text">{group.label}</h2>
          <ul className="flex flex-col gap-3">
            {group.items.map((journal) => (
              <li key={journal.id}>
                <ReviewItemCard
                  journal={journal}
                  onReview={() => setReviewingId(journal.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {data.items.length === 0 ? (
        <EmptyText>이 페이지에는 예정된 복습이 없어요.</EmptyText>
      ) : null}
      <Pagination
        tab="upcoming"
        page={data.page}
        totalPages={data.totalPages}
      />
      <ReviewSheet
        journalId={reviewingId}
        onClose={() => setReviewingId(null)}
      />
    </div>
  );
}

function DoneTab({ page }: { page: number }) {
  const { data, isPending, isError, refetch, isPlaceholderData } =
    useReviewList("done", page);

  if (isPending) return <ListSkeleton />;
  if (isError) return <LoadError onRetry={() => refetch()} />;
  if (data.total === 0) {
    return <EmptyText>아직 복습한 기록이 없어요.</EmptyText>;
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-6 transition-opacity",
        isPlaceholderData && "opacity-60",
      )}
    >
      <ul className="flex flex-col gap-3">
        {data.items.map((item) => (
          <li key={item.session.id}>
            <DoneItemCard item={item} />
          </li>
        ))}
      </ul>
      {data.items.length === 0 ? (
        <EmptyText>이 페이지에는 복습 이력이 없어요.</EmptyText>
      ) : null}
      <Pagination tab="done" page={data.page} totalPages={data.totalPages} />
    </div>
  );
}

/** 항목 카드: 제목, 분야, 원래 학습일, 예정일 또는 "N일 지연", 마지막 이해도 + [복습하기] */
function ReviewItemCard({
  journal,
  onReview,
}: {
  journal: JournalSummary;
  onReview: () => void;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl bg-paper p-5 shadow-card sm:flex-row sm:items-center sm:gap-4 sm:p-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-text-muted">
          <CategoryLabel category={journal.category} />
          <span aria-hidden>·</span>
          <span>{formatStudyDate(journal.studyDate)} 학습</span>
        </div>
        <h3 className="mt-2 line-clamp-2 text-[17px] leading-[1.45] font-semibold">
          <Link
            href={`/journal/${journal.id}`}
            className="text-text outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {journal.title || (
              <span className="text-text-muted">제목 없음</span>
            )}
          </Link>
        </h3>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-text-muted">
          <ReviewChip review={journal.review} />
          <UnderstandingDots level={journal.understanding.current} />
        </div>
      </div>
      <Button onClick={onReview} className="h-11 shrink-0 touch-target sm:h-10">
        복습하기
      </Button>
    </article>
  );
}

function DoneItemCard({ item }: { item: DoneReviewItem }) {
  const { session, journal } = item;
  return (
    <article className="rounded-xl bg-paper p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-text-muted">
        <time dateTime={session.reviewedAt} className="tabular-nums">
          {formatReviewedAt(session.reviewedAt)} 복습
        </time>
        <span aria-hidden>·</span>
        <CategoryLabel category={journal.category} />
      </div>
      <h3 className="mt-2 line-clamp-2 text-[17px] leading-[1.45] font-semibold">
        <Link
          href={`/journal/${journal.id}`}
          className="text-text outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {journal.title || <span className="text-text-muted">제목 없음</span>}
        </Link>
      </h3>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-text-muted">
        <span className="text-text">
          {session.understandingLevel === null
            ? "이해도 미입력"
            : `${UNDERSTANDING_LABELS[session.understandingLevel]}(${session.understandingLevel})`}
        </span>
        <span>
          {session.nextReviewDate
            ? `다음 ${formatStudyDate(session.nextReviewDate)}`
            : "복습 끝"}
        </span>
      </div>
      {session.memo ? (
        <p className="mt-2 truncate text-[13px] text-text-muted">
          {session.memo}
        </p>
      ) : null}
    </article>
  );
}

function Pagination({
  tab,
  page,
  totalPages,
}: {
  tab: ReviewTab;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  const arrow = (target: number, label: string, icon: React.ReactNode) =>
    target < 1 || target > totalPages ? (
      <span
        aria-disabled
        className={cn(buttonVariants({ variant: "ghost" }), "opacity-40")}
      >
        {icon}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </span>
    ) : (
      <Link
        href={reviewHref(tab, target)}
        className={buttonVariants({ variant: "ghost" })}
      >
        {icon}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </Link>
    );
  return (
    <nav aria-label="페이지" className="flex items-center justify-center gap-1">
      {arrow(page - 1, "이전", <ChevronLeft />)}
      <span className="px-3 text-[15px] text-text-muted tabular-nums">
        {page} / {totalPages}
      </span>
      {arrow(page + 1, "다음", <ChevronRight />)}
    </nav>
  );
}

function EmptyText({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl bg-surface-soft p-6 text-center text-[15px] text-text-muted">
      {children}
    </p>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl bg-surface-soft p-6">
      <p className="text-text">복습 목록을 불러오지 못했어요.</p>
      <button
        type="button"
        onClick={onRetry}
        className={buttonVariants({ variant: "secondary" })}
      >
        다시 시도
      </button>
    </div>
  );
}

export function ListSkeleton() {
  return (
    <ul aria-busy className="flex flex-col gap-3">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-32 animate-pulse rounded-xl bg-surface-soft" />
      ))}
    </ul>
  );
}
