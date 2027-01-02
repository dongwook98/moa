"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";

import { Mascot } from "@/components/mascot/mascot";
import { buttonVariants } from "@/components/ui/button";
import { cardStyles } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryBoundary } from "@/components/ui/query-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatDuration,
  formatMonthDay,
  formatStudyDate,
} from "@/features/journal/format";
import { CategoryLabel, Chip } from "@/features/journal/journal-parts";
import { cn } from "@/lib/utils";
import type { Dashboard } from "@/server/services/dashboard-view";
import type { JournalSummary } from "@/server/services/journal-view";

import { barHeight, greetingLine } from "./format";
import { dashboardQueries } from "./queries";

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

/**
 * SCREENS §3 대시보드. 응답이 하나라 경계도 하나다. 실패하면 데이터 카드마다 오류를 보여 주고,
 * 인사 카드와 [새 기록]은 그대로 둔다(SCREENS §0 "위젯 오류").
 */
export function DashboardView() {
  return (
    <QueryBoundary
      fallback={<DashboardSkeleton />}
      renderError={(retry) => <DashboardLayout data={null} onRetry={retry} />}
    >
      <DashboardContent />
    </QueryBoundary>
  );
}

function DashboardContent() {
  const { data } = useSuspenseQuery(dashboardQueries.all());
  if (data.isNewUser) return <NewUserEmpty />;
  return <DashboardLayout data={data} />;
}

/** data가 null이면 데이터 카드마다 오류를 보여 준다. */
function DashboardLayout({
  data,
  onRetry,
}: {
  data: Dashboard | null;
  onRetry?: () => void;
}) {
  const failed = <WidgetError onRetry={() => onRetry?.()} />;

  return (
    <div className="flex flex-col gap-4">
      <GreetingCard
        dueCount={
          data ? data.review.todayCount + data.review.overdueCount : null
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:items-start lg:gap-4">
        <Card label="오늘">
          {data ? <TodaySummary today={data.today} /> : failed}
        </Card>
        <Card label="이번 주">
          {data ? <WeekSummary week={data.week} /> : failed}
        </Card>
        <Card
          label="복습"
          prominent
          action={data ? <ReviewCounts review={data.review} /> : undefined}
          className="col-span-2 lg:col-span-1"
        >
          {data ? <ReviewSummary review={data.review} /> : failed}
        </Card>
      </div>
      <Card
        label="최근 기록"
        prominent
        action={
          <Link
            href="/journal"
            className="-my-2 inline-flex min-h-11 items-center rounded-sm text-body font-semibold text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            전체 보기
          </Link>
        }
      >
        {data ? <RecentList journals={data.recent} /> : failed}
      </Card>
    </div>
  );
}

function GreetingCard({ dueCount }: { dueCount: number | null }) {
  return (
    <section className="flex items-center gap-4 rounded-2xl bg-surface-soft p-5 sm:gap-5 sm:px-6">
      <Mascot size="md" preload className="size-20 shrink-0 sm:size-24" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-card-title font-semibold text-text sm:text-section">
            오늘도 만나서 반가워요!
          </h2>
          <p className="text-body text-text-muted">{greetingLine(dueCount)}</p>
        </div>
        <Link href="/journal/new" className={buttonVariants()}>
          새 기록 +
        </Link>
      </div>
    </section>
  );
}

function Card({
  label,
  prominent = false,
  action,
  className,
  children,
}: {
  label: string;
  /** 목록 카드는 Card Title 크기, 숫자 카드는 caption 크기 제목 */
  prominent?: boolean;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        cardStyles,
        "flex min-w-0 flex-col gap-2 p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          className={
            prominent
              ? "text-card-title font-semibold text-text"
              : "text-caption font-normal text-text-muted"
          }
        >
          {label}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function BigNumber({ children }: { children: ReactNode }) {
  return (
    <p className="text-title font-bold text-text tabular-nums">{children}</p>
  );
}

function TodaySummary({ today }: { today: Dashboard["today"] }) {
  return (
    <>
      <BigNumber>{formatDuration(today.minutes)}</BigNumber>
      <p className="text-caption text-text-muted">기록 {today.count}개</p>
    </>
  );
}

function WeekSummary({ week }: { week: Dashboard["week"] }) {
  const max = Math.max(...week.daily.map((day) => day.minutes));
  const description = week.daily
    .map((day, i) => `${WEEKDAYS[i]} ${formatDuration(day.minutes)}`)
    .join(", ");
  return (
    <>
      <BigNumber>{formatDuration(week.minutes)}</BigNumber>
      <div
        role="img"
        aria-label={`요일별 학습 시간: ${description}`}
        className="mt-1 grid grid-cols-7 gap-2"
      >
        {week.daily.map((day, i) => (
          <div key={day.date} className="flex flex-col items-center gap-1">
            <div className="flex h-9 w-full items-end">
              <div
                className={cn(
                  "w-full rounded-xs",
                  day.count === 0 ? "bg-border" : "bg-brand",
                )}
                style={{ height: `${barHeight(day.minutes, max)}%` }}
              />
            </div>
            <span className="text-micro text-text-muted">{WEEKDAYS[i]}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function ReviewCounts({ review }: { review: Dashboard["review"] }) {
  return (
    <p className="flex shrink-0 gap-2">
      <Chip className="bg-success-bg text-success">
        오늘 예정 {review.todayCount}
      </Chip>
      <Chip className="bg-warning-bg text-warning">
        지연 {review.overdueCount}
      </Chip>
    </p>
  );
}

function ReviewSummary({ review }: { review: Dashboard["review"] }) {
  return (
    <div className="flex flex-1 flex-col gap-3">
      {review.todayCount + review.overdueCount === 0 ? (
        <p className="text-body text-text-muted">오늘은 복습할 기록이 없어요</p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-border">
            {review.top.map((journal) => (
              <ReviewItem key={journal.id} journal={journal} />
            ))}
          </ul>
          <Link
            href="/review"
            className={cn(buttonVariants({ variant: "secondary" }), "mt-auto")}
          >
            복습하러 가기
          </Link>
        </>
      )}
    </div>
  );
}

function ReviewItem({ journal }: { journal: JournalSummary }) {
  const overdueDays = journal.review?.overdueDays ?? 0;
  return (
    <li className="flex items-center justify-between gap-3 py-3 first:pt-0">
      <div className="min-w-0">
        <p className="truncate text-body font-semibold text-text">
          {journal.title || <span className="text-text-muted">제목 없음</span>}
        </p>
        <p className="mt-1 flex items-center gap-x-2 text-micro text-text-muted">
          <CategoryLabel category={journal.category} />
          <span aria-hidden>·</span>
          <span>{formatMonthDay(journal.studyDate)} 기록</span>
        </p>
      </div>
      {overdueDays > 0 ? (
        <Chip className="shrink-0 bg-warning-bg text-warning">
          {overdueDays}일 지연
        </Chip>
      ) : (
        <Chip className="shrink-0 bg-success-bg text-success">오늘</Chip>
      )}
    </li>
  );
}

function RecentList({ journals }: { journals: JournalSummary[] }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {journals.map((journal) => (
        <li key={journal.id}>
          <Link
            href={`/journal/${journal.id}`}
            className="-mx-2 flex flex-col gap-1 rounded-lg px-2 py-3 outline-none hover:bg-surface-soft/60 focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:gap-4"
          >
            <span className="min-w-0 flex-1 truncate text-body font-semibold text-text">
              {journal.title || (
                <span className="text-text-muted">제목 없음</span>
              )}
            </span>
            <span className="flex flex-wrap items-center gap-x-2 text-micro text-text-muted sm:shrink-0 sm:text-caption">
              <CategoryLabel category={journal.category} />
              <span aria-hidden>·</span>
              <time dateTime={journal.studyDate}>
                {formatStudyDate(journal.studyDate)}
              </time>
              <span aria-hidden>·</span>
              <span className="tabular-nums">
                {formatDuration(journal.durationMinutes)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function WidgetError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 text-body text-text-muted">
      <span>불러오지 못했어요</span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center rounded-sm font-semibold text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        다시 시도
      </button>
    </div>
  );
}

/** 기록이 하나도 없을 때. 2~4를 숨기고 모아(공부하기) 하나만 둔다(SCREENS §3, DESIGN §6.3). */
function NewUserEmpty() {
  return (
    <EmptyState
      mascot={<Mascot expression="studying" size="lg" preload />}
      title="첫 기록을 남겨볼까요?"
      titleAs="h2"
      description={
        <>
          오늘 배운 것 하나면 충분해요.
          <br />
          기록이 쌓이면 여기에 요약이 보여요.
        </>
      }
      action={
        <Link href="/journal/new" className={buttonVariants()}>
          첫 기록 쓰기
        </Link>
      }
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-4">
      <Skeleton className="h-[120px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:items-start lg:gap-4">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="col-span-2 h-48 rounded-xl lg:col-span-1 lg:h-32" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
