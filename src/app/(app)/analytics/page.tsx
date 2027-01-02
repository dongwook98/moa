import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import {
  AnalyticsView,
  AnalyticsSkeleton,
} from "@/features/analytics/analytics-view";
import { parseAnalyticsParams } from "@/features/analytics/params";
import { analyticsQueries } from "@/features/analytics/queries";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { getAnalytics } from "@/server/services/analytics-service";

export const metadata: Metadata = { title: "분석" };

/** SCREENS §9 */
export default function AnalyticsPage({
  searchParams,
}: PageProps<"/analytics">) {
  return (
    <PageContainer>
      <PageHeader title="분석" />
      <Suspense fallback={<AnalyticsSkeleton />}>
        <PrefetchedAnalytics searchParams={searchParams} />
      </Suspense>
    </PageContainer>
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
    queryKey: analyticsQueries.detail(params).queryKey,
    queryFn: () => getAnalytics(user.id, params),
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AnalyticsView />
    </HydrationBoundary>
  );
}
