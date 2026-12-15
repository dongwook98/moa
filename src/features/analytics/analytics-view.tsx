"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { Mascot } from "@/components/mascot/mascot";
import { buttonVariants } from "@/components/ui/button";
import { formatDuration } from "@/features/journal/format";
import { cn } from "@/lib/utils";
import type { AnalyticsQuery } from "@/lib/validations/analytics";
import type { Analytics } from "@/server/services/analytics-aggregate";

import { CategoryBreakdown } from "./category-breakdown";
import { DailyChart } from "./daily-chart";
import { changeOf, COMPARE_LABEL, formatRange, summarize } from "./format";
import { PERIOD_GROUP_ID, PeriodPicker } from "./period-picker";
import {
  analyticsKeys,
  fetchAnalytics,
  parseAnalyticsParams,
  toSearchParams,
} from "./queries";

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
        <div className="flex flex-col items-start gap-3 rounded-xl bg-surface-soft p-6">
          <p className="text-text">분석을 불러오지 못했어요.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className={buttonVariants({ variant: "secondary" })}
          >
            다시 시도
          </button>
        </div>
      ) : (
        <div
          aria-busy={isPlaceholderData}
          className={cn(
            "flex flex-col gap-4 transition-opacity",
            isPlaceholderData && "opacity-60",
          )}
        >
          <p className="text-[13px] text-text-muted">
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

      <p className="rounded-xl bg-surface-soft p-4 text-[14px] leading-[1.6] text-text">
        {summarize(params.preset, data)}
      </p>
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
        "flex items-center justify-between gap-3 rounded-xl bg-paper p-4 shadow-card sm:p-5",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-[13px] font-normal text-text-muted">{label}</h2>
        <p className="text-[22px] leading-[1.3] font-bold text-text tabular-nums sm:text-[24px]">
          {value}
        </p>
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
        "text-[12px] font-semibold tabular-nums",
        change.trend === "up" ? "text-success" : "text-text-muted",
      )}
    >
      {label} {change.text}
    </p>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl bg-paper p-5 shadow-card sm:p-6">
      <h2 className="text-[17px] leading-[1.45] font-semibold text-text">
        {title}
      </h2>
      {children}
    </section>
  );
}

function EmptyPeriod() {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl bg-paper p-6 shadow-card">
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
    </div>
  );
}

function AnalyticsBodySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <div className="h-5 w-48 animate-pulse rounded-md bg-surface-soft" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 h-24 animate-pulse rounded-xl bg-surface-soft sm:col-span-1" />
        <div className="h-24 animate-pulse rounded-xl bg-surface-soft" />
        <div className="h-24 animate-pulse rounded-xl bg-surface-soft" />
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-surface-soft" />
      <div className="h-40 animate-pulse rounded-xl bg-surface-soft" />
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-[52px] animate-pulse rounded-lg bg-surface-soft" />
      <AnalyticsBodySkeleton />
    </div>
  );
}
