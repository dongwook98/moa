"use client";

import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  type TooltipContentProps,
} from "recharts";
import type {
  NameType,
  ValueType,
} from "recharts/types/component/DefaultTooltipContent";

import { formatDuration, formatStudyDate } from "@/features/journal/format";
import { isoDateToDbDate } from "@/lib/dates";
import type { DailyPoint } from "@/server/services/analytics-aggregate";

const weekdayFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "UTC",
  weekday: "short",
});

/** 7일이면 요일, 그보다 길면 날짜(일)를 축에 쓴다. */
function tickLabel(date: string, days: number) {
  return days <= 7
    ? weekdayFormatter.format(isoDateToDbDate(date))
    : String(Number(date.slice(8)));
}

function DailyTooltip({
  active,
  payload,
}: TooltipContentProps<ValueType, NameType>) {
  const point = payload?.[0]?.payload as DailyPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg bg-paper px-3 py-2 text-[13px] shadow-raised">
      <p className="font-semibold text-text">{formatStudyDate(point.date)}</p>
      <p className="text-text-muted tabular-nums">
        {formatDuration(point.minutes)} · 기록 {point.count}개
      </p>
    </div>
  );
}

/** 일별 학습 시간 막대(SCREENS §9). 빈 날은 0. 같은 내용은 텍스트 요약으로도 제공한다. */
export function DailyChart({ daily }: { daily: DailyPoint[] }) {
  return (
    <div className="h-48 w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={daily}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
          accessibilityLayer={false}
        >
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={8}
            tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            tickFormatter={(date: string) => tickLabel(date, daily.length)}
          />
          <Tooltip
            content={DailyTooltip}
            cursor={{ fill: "var(--surface-soft)" }}
          />
          <Bar
            dataKey="minutes"
            fill="var(--brand)"
            radius={[8, 8, 4, 4]}
            maxBarSize={40}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
