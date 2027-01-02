import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { MonthCalendar } from "@/features/calendar/month-calendar";
import {
  dayJournalsParams,
  parseCalendarParams,
} from "@/features/calendar/params";
import { calendarQueries } from "@/features/calendar/queries";
import { journalQueries } from "@/features/journal/queries";
import { ViewSwitch } from "@/features/journal/view-switch";
import { requireUser } from "@/lib/auth/session";
import { APP_TIMEZONE, monthInTimeZone } from "@/lib/dates";
import { getQueryClient } from "@/lib/query/get-query-client";
import { getCalendarMonth } from "@/server/services/calendar-service";
import { listJournals } from "@/server/services/journal-service";

export const metadata: Metadata = { title: "캘린더" };

/** SCREENS §7. 기록 탭 안의 캘린더 보기(D32). */
export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <PageContainer width="wide">
      <PageHeader title="기록" beside={<ViewSwitch current="calendar" />} />
      <Suspense fallback={<CalendarSkeleton />}>
        <PrefetchedCalendar searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

/** 서버에서 service를 직접 불러 그 달 요약을 채운다(TECH_SPEC §6). */
async function PrefetchedCalendar({
  searchParams,
}: Pick<PageProps<"/calendar">, "searchParams">) {
  const user = await requireUser("/calendar");
  const { month: rawMonth, date: rawDate } = await searchParams;
  const { month, date } = parseCalendarParams(
    {
      month: typeof rawMonth === "string" ? rawMonth : undefined,
      date: typeof rawDate === "string" ? rawDate : undefined,
    },
    monthInTimeZone(APP_TIMEZONE),
  );

  const queryClient = getQueryClient();
  // 선택한 날짜가 있으면 그날 기록 목록도 함께 채운다.
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: calendarQueries.month(month).queryKey,
      queryFn: () => getCalendarMonth(user.id, month),
    }),
    date
      ? queryClient.prefetchQuery({
          queryKey: journalQueries.list(dayJournalsParams(date)).queryKey,
          queryFn: () => listJournals(user.id, dayJournalsParams(date)),
        })
      : undefined,
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <MonthCalendar />
    </HydrationBoundary>
  );
}

function CalendarSkeleton() {
  return (
    <div
      aria-busy
      className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]"
    >
      <Skeleton className="h-[26rem] rounded-xl lg:h-[36rem]" />
      <Skeleton className="h-32 rounded-xl" />
    </div>
  );
}
