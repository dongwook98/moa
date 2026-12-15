import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import {
  AnalyticsView,
  AnalyticsSkeleton,
} from "@/features/analytics/analytics-view";
import {
  analyticsKeys,
  parseAnalyticsParams,
} from "@/features/analytics/queries";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { getAnalytics } from "@/server/services/analytics-service";

export const metadata: Metadata = { title: "분석" };

/** SCREENS §9 */
export default function AnalyticsPage({
  searchParams,
}: PageProps<"/analytics">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8 sm:py-10">
      <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
        분석
      </h1>
      <Suspense fallback={<AnalyticsSkeleton />}>
        <PrefetchedAnalytics searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** 서버에서 service를 직접 불러 선택 기간을 채운다(TECH_SPEC §6). */
async function PrefetchedAnalytics({
  searchParams,
}: Pick<PageProps<"/analytics">, "searchParams">) {
  const user = await requireUser("/analytics");
  const params = parseAnalyticsParams(await searchParams);

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: analyticsKeys.detail(params),
    queryFn: () => getAnalytics(user.id, params),
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AnalyticsView />
    </HydrationBoundary>
  );
}
