"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cardStyles } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDuration, formatStudyDate } from "@/features/journal/format";
import { JournalCard } from "@/features/journal/journal-card";
import { CATEGORY_DOT } from "@/features/journal/journal-parts";
import { fetchJournalList, journalKeys } from "@/features/journal/queries";
import {
  addMonths,
  APP_TIMEZONE,
  monthGrid,
  monthInTimeZone,
  todayInTimeZone,
  type ISODate,
  type ISOMonth,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { CalendarDay } from "@/server/services/calendar-view";

import { calendarHref, parseCalendarParams } from "./params";
import { dayJournalsParams } from "./params";
import { calendarKeys, fetchCalendarMonth } from "./queries";

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
const MAX_DOTS = 3;

/** URL의 month·date가 원천이다(TECH_SPEC §6). */
function useCalendarParams() {
  const searchParams = useSearchParams();
  const [currentMonth] = useState(() => monthInTimeZone(APP_TIMEZONE));
  return parseCalendarParams(
    { month: searchParams.get("month"), date: searchParams.get("date") },
    currentMonth,
  );
}

function formatMonth(month: ISOMonth) {
  const [year, monthNumber] = month.split("-").map(Number);
  return `${year}년 ${monthNumber}월`;
}

function newJournalHref(date: ISODate) {
  return `/journal/new?${new URLSearchParams({ date })}`;
}

/** SCREENS §7: 월 그리드 + 선택 날짜 패널(데스크톱 오른쪽, 모바일 아래) */
export function MonthCalendar() {
  const { month, date } = useCalendarParams();
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <section aria-label="월간 캘린더" className="flex flex-col gap-4">
        <MonthNav month={month} />
        <MonthGrid month={month} selected={date} />
      </section>
      <DayPanel date={date} />
    </div>
  );
}

function MonthNav({ month }: { month: ISOMonth }) {
  const [today] = useState(() => todayInTimeZone(APP_TIMEZONE));
  const arrow = buttonVariants({ variant: "ghost", size: "icon" });
  return (
    <div className="flex items-center gap-1">
      <Link
        href={calendarHref(addMonths(month, -1))}
        scroll={false}
        aria-label="이전 달"
        className={cn(arrow, "size-11")}
      >
        <ChevronLeft aria-hidden />
      </Link>
      <h2 className="min-w-[8.5rem] text-center text-section font-semibold text-text tabular-nums">
        {formatMonth(month)}
      </h2>
      <Link
        href={calendarHref(addMonths(month, 1))}
        scroll={false}
        aria-label="다음 달"
        className={cn(arrow, "size-11")}
      >
        <ChevronRight aria-hidden />
      </Link>
      <Link
        href={calendarHref(today.slice(0, 7), today)}
        scroll={false}
        className={cn(buttonVariants({ variant: "secondary" }), "ml-auto")}
      >
        오늘
      </Link>
    </div>
  );
}

function MonthGrid({
  month,
  selected,
}: {
  month: ISOMonth;
  selected: ISODate | null;
}) {
  const [today] = useState(() => todayInTimeZone(APP_TIMEZONE));
  const { data, isPending, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: calendarKeys.month(month),
    queryFn: () => fetchCalendarMonth(month),
    placeholderData: keepPreviousData,
  });

  if (isError) {
    return (
      <Notice className="flex flex-col items-start gap-3">
        <p className="text-text">캘린더를 불러오지 못했어요.</p>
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

  // 이전 달 데이터가 남아 있는 동안에는 요약을 그리지 않는다(날짜가 달라서).
  const days = new Map<ISODate, CalendarDay>(
    data && !isPlaceholderData ? data.days.map((day) => [day.date, day]) : [],
  );
  const loading = isPending || isPlaceholderData;

  return (
    <table
      aria-busy={loading || undefined}
      className={cn(
        cardStyles,
        "w-full table-fixed border-separate border-spacing-0.5 p-2 sm:border-spacing-1 sm:p-3",
      )}
    >
      <thead>
        <tr>
          {WEEKDAYS.map((weekday) => (
            <th
              key={weekday}
              scope="col"
              abbr={`${weekday}요일`}
              className="pb-1 text-caption font-medium text-text-muted"
            >
              {weekday}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthGrid(month).map((week, i) => (
          <tr key={i}>
            {week.map((date, j) => (
              <td key={date ?? `empty-${j}`} className="p-0 align-top">
                {date && (
                  <DayCell
                    date={date}
                    summary={days.get(date)}
                    isToday={date === today}
                    isSelected={date === selected}
                  />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function dayLabel(
  date: ISODate,
  summary: CalendarDay | undefined,
  isToday: boolean,
  isSelected: boolean,
) {
  const parts = [formatStudyDate(date)];
  if (isToday) parts.push("오늘");
  if (isSelected) parts.push("선택됨");
  if (summary) {
    parts.push(`기록 ${summary.count}개`);
    if (summary.totalMinutes > 0) {
      parts.push(formatDuration(summary.totalMinutes));
    }
  } else {
    parts.push("기록 없음");
  }
  return parts.join(", ");
}

function DayCell({
  date,
  summary,
  isToday,
  isSelected,
}: {
  date: ISODate;
  summary: CalendarDay | undefined;
  isToday: boolean;
  isSelected: boolean;
}) {
  const extra = summary ? summary.count - summary.categoryColors.length : 0;
  return (
    <Link
      href={calendarHref(date.slice(0, 7), date)}
      scroll={false}
      aria-label={dayLabel(date, summary, isToday, isSelected)}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "flex h-16 w-full flex-col items-center gap-1 rounded-sm px-1 py-1 transition-colors outline-none hover:bg-surface-soft focus-visible:ring-2 focus-visible:ring-ring sm:h-20 lg:h-24 lg:items-start lg:p-2",
        isSelected && "bg-selected hover:bg-selected",
      )}
    >
      <span
        className={cn(
          "flex size-7 items-center justify-center rounded-full text-body text-text tabular-nums",
          isToday && "bg-action font-semibold text-action-fg",
        )}
      >
        {Number(date.slice(8))}
      </span>
      {summary && (
        <span aria-hidden className="flex items-center gap-1">
          {summary.categoryColors.slice(0, MAX_DOTS).map((color, i) => (
            <span
              key={i}
              className={cn("size-1.5 rounded-full", CATEGORY_DOT[color])}
            />
          ))}
          {extra > 0 && (
            <span className="text-micro leading-none text-text-muted tabular-nums">
              +{extra}
            </span>
          )}
        </span>
      )}
      {summary && summary.totalMinutes > 0 && (
        <span
          aria-hidden
          className="hidden text-micro text-text-muted tabular-nums lg:block"
        >
          {formatDuration(summary.totalMinutes)}
        </span>
      )}
    </Link>
  );
}

/** 선택 날짜의 기록 목록 + [이 날짜로 새 기록] */
function DayPanel({ date }: { date: ISODate | null }) {
  if (!date) {
    return (
      <Notice as="aside" className="text-text-muted">
        날짜를 고르면 그날의 기록이 보여요.
      </Notice>
    );
  }
  return (
    <section
      aria-label={`${formatStudyDate(date)} 기록`}
      className="flex flex-col gap-3"
    >
      <h2 className="text-card-title font-semibold text-text">
        {formatStudyDate(date, { withYear: true })}
      </h2>
      <DayJournals key={date} date={date} />
    </section>
  );
}

function DayJournals({ date }: { date: ISODate }) {
  const params = dayJournalsParams(date);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: journalKeys.list(params),
    queryFn: () => fetchJournalList(params),
  });

  if (isPending) {
    return (
      <ul aria-busy className="flex flex-col gap-3">
        {[0, 1].map((i) => (
          <li key={i}>
            <Skeleton className="h-32 rounded-xl" />
          </li>
        ))}
      </ul>
    );
  }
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
  if (data.items.length === 0) {
    return (
      <Notice className="flex flex-col items-start gap-3">
        <p className="text-text">이 날은 기록이 없어요</p>
        <Link href={newJournalHref(date)} className={buttonVariants()}>
          <Plus aria-hidden />이 날짜로 새 기록
        </Link>
      </Notice>
    );
  }
  return (
    <>
      <ul className="flex flex-col gap-3">
        {data.items.map((journal) => (
          <li key={journal.id}>
            <JournalCard journal={journal} />
          </li>
        ))}
      </ul>
      <Link
        href={newJournalHref(date)}
        className={cn(buttonVariants({ variant: "secondary" }), "self-start")}
      >
        <Plus aria-hidden />이 날짜로 새 기록
      </Link>
    </>
  );
}
