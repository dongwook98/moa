"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { Mascot } from "@/components/mascot/mascot";
import { buttonVariants } from "@/components/ui/button";
import { Card, cardStyles } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDuration } from "@/features/journal/format";
import { cn } from "@/lib/utils";
import type { AnalyticsQuery } from "@/lib/validations/analytics";
import type { Analytics } from "@/server/services/analytics-aggregate";

import { CategoryBreakdown } from "./category-breakdown";
import { DailyChart } from "./daily-chart";
import { changeOf, COMPARE_LABEL, formatRange, summarize } from "./format";
import { PERIOD_GROUP_ID, PeriodPicker } from "./period-picker";
import { parseAnalyticsParams, toSearchParams } from "./params";
import { analyticsKeys, fetchAnalytics } from "./queries";

/** URL이 기간 선택의 원천이다(SCREENS §9 "URL 반영"). */
function useAnalyticsParams(): AnalyticsQuery {
  const searchParams = useSearchParams();
  return parseAnalyticsParams(Object.fromEntries(searchParams));
}

/** SCREENS §9 분석 */
export function AnalyticsView() {
  const params = useAnalyticsParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data, isPending, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: analyticsKeys.detail(params),
    queryFn: () => fetchAnalytics(params),
    placeholderData: keepPreviousData,
  });

  function changePeriod(next: AnalyticsQuery) {
    router.replace(`${pathname}?${toSearchParams(next)}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-4">
      <PeriodPicker
        key={params.preset === "custom" ? "custom" : "preset"}
        params={params}
        range={data?.range}
        onChange={changePeriod}
      />
      {isPending ? (
        <AnalyticsBodySkeleton />
      ) : isError ? (
        <Notice className="flex flex-col items-start gap-3">
          <p className="text-text">분석을 불러오지 못했어요.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className={buttonVariants({ variant: "secondary" })}
          >
            다시 시도
          </button>
        </Notice>
      ) : (
        <div
          aria-busy={isPlaceholderData}
          className={cn(
            "flex flex-col gap-4 transition-opacity",
            isPlaceholderData && "opacity-60",
          )}
        >
          <p className="text-caption text-text-muted">
            {formatRange(data.range)}
          </p>
          {data.totals.count === 0 ? (
            <EmptyPeriod />
          ) : (
            <AnalyticsBody data={data} params={params} />
          )}
        </div>
      )}
    </div>
  );
}

function AnalyticsBody({
  data,
  params,
}: {
  data: Analytics;
  params: AnalyticsQuery;
}) {
  const { totals, previous } = data;
  const compareLabel = COMPARE_LABEL[params.preset];
  // 비교 문구가 증가(+%)일 때만. 이전 값이 0이면 "-"(비교 불가)라 모아도 없다.
  const minutesUp =
    previous !== null &&
    changeOf(totals.minutes, previous.minutes).trend === "up";

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard
          className="col-span-2 sm:col-span-1"
          label="학습 시간"
          value={formatDuration(totals.minutes)}
          comparison={
            previous && (
              <Comparison
                label={compareLabel}
                current={totals.minutes}
                previous={previous.minutes}
              />
            )
          }
          aside={minutesUp && <Mascot expression="proud" size="sm" preload />}
        />
        <StatCard
          label="학습 일수"
          value={`${totals.studyDays}일`}
          comparison={
            previous && (
              <Comparison
                label={compareLabel}
                current={totals.studyDays}
                previous={previous.studyDays}
              />
            )
          }
        />
        <StatCard
          label="기록 수"
          value={`${totals.count}개`}
          comparison={
            previous && (
              <Comparison
                label={compareLabel}
                current={totals.count}
                previous={previous.count}
              />
            )
          }
        />
      </div>

      <Section title="일별 학습 시간">
        <DailyChart daily={data.daily} />
      </Section>

      <Section title="분야별">
        <CategoryBreakdown shares={data.byCategory} />
      </Section>

      <Notice as="p" className="p-4">
        {summarize(params.preset, data)}
      </Notice>
    </>
  );
}

function StatCard({
  label,
  value,
  comparison,
  aside,
  className,
}: {
  label: string;
  value: string;
  comparison: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        cardStyles,
        "flex items-center justify-between gap-3 p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-caption font-normal text-text-muted">{label}</h2>
        <p className="text-title font-bold text-text tabular-nums">{value}</p>
        {comparison}
      </div>
      {aside}
    </section>
  );
}

function Comparison({
  label,
  current,
  previous,
}: {
  label: string;
  current: number;
  previous: number;
}) {
  const change = changeOf(current, previous);
  return (
    <p
      className={cn(
        "text-micro font-semibold tabular-nums",
        change.trend === "up" ? "text-success" : "text-text-muted",
      )}
    >
      {label} {change.text}
    </p>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card as="section" className="flex flex-col gap-4">
      <h2 className="text-card-title font-semibold text-text">{title}</h2>
      {children}
    </Card>
  );
}

function EmptyPeriod() {
  return (
    <Card className="flex flex-col items-start gap-3 p-6 sm:p-6">
      <p className="text-text">이 기간에는 기록이 없어요</p>
      <button
        type="button"
        onClick={() =>
          document
            .getElementById(PERIOD_GROUP_ID)
            ?.querySelector<HTMLButtonElement>(
              "button:not([aria-pressed=true])",
            )
            ?.focus()
        }
        className={buttonVariants({ variant: "secondary" })}
      >
        다른 기간 보기
      </button>
    </Card>
  );
}

function AnalyticsBodySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <Skeleton className="h-5 w-48" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Skeleton className="col-span-2 h-24 rounded-xl sm:col-span-1" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-[52px]" />
      <AnalyticsBodySkeleton />
    </div>
  );
}
