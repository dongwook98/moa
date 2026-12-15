import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { MonthCalendar } from "@/features/calendar/month-calendar";
import { parseCalendarParams } from "@/features/calendar/params";
import { calendarKeys } from "@/features/calendar/queries";
import { ViewSwitch } from "@/features/journal/view-switch";
import { requireUser } from "@/lib/auth/session";
import { APP_TIMEZONE, monthInTimeZone } from "@/lib/dates";
import { getQueryClient } from "@/lib/query/get-query-client";
import { getCalendarMonth } from "@/server/services/calendar-service";

export const metadata: Metadata = { title: "캘린더" };

/** SCREENS §7. 기록 탭 안의 캘린더 보기(D32). */
export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-5 py-8 sm:py-10">
      <div className="flex items-center gap-3">
        <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
          기록
        </h1>
        <ViewSwitch current="calendar" />
      </div>
      <Suspense fallback={<CalendarSkeleton />}>
        <PrefetchedCalendar searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** 서버에서 service를 직접 불러 그 달 요약을 채운다(TECH_SPEC §6). */
async function PrefetchedCalendar({
  searchParams,
}: Pick<PageProps<"/calendar">, "searchParams">) {
  const user = await requireUser("/calendar");
  const { month: rawMonth } = await searchParams;
  const { month } = parseCalendarParams(
    { month: typeof rawMonth === "string" ? rawMonth : undefined },
    monthInTimeZone(APP_TIMEZONE),
  );

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: calendarKeys.month(month),
    queryFn: () => getCalendarMonth(user.id, month),
  });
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
      <div className="h-[26rem] animate-pulse rounded-xl bg-surface-soft lg:h-[36rem]" />
      <div className="h-32 animate-pulse rounded-xl bg-surface-soft" />
    </div>
  );
}
