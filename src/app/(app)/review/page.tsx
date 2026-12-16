import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { reviewKeys } from "@/features/review/queries";
import { ListSkeleton, ReviewList } from "@/features/review/review-list";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { reviewListQuerySchema } from "@/lib/validations/review";
import {
  listDoneReviews,
  listTodayReviews,
  listUpcomingReviews,
} from "@/server/services/review-service";

export const metadata: Metadata = { title: "복습" };

/** SCREENS §8 */
export default function ReviewPage({ searchParams }: PageProps<"/review">) {
  return (
    <PageContainer>
      <PageHeader title="복습" />
      <Suspense fallback={<ListSkeleton />}>
        <PrefetchedReviewList searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

/** 서버에서 service를 직접 불러 지금 탭을 채운다(TECH_SPEC §6). */
async function PrefetchedReviewList({
  searchParams,
}: Pick<PageProps<"/review">, "searchParams">) {
  const user = await requireUser("/review");
  const { tab, page } = await searchParams;
  const parsed = reviewListQuerySchema.safeParse({
    tab: typeof tab === "string" ? tab : undefined,
    page: typeof page === "string" ? page : undefined,
  });
  const params = parsed.success
    ? parsed.data
    : ({ tab: "today", page: 1 } as const);

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: reviewKeys.list(params.tab, params.page),
    // 탭마다 응답 형식이 달라 key의 tab으로 구분한다.
    queryFn: (): Promise<unknown> =>
      params.tab === "today"
        ? listTodayReviews(user.id)
        : params.tab === "upcoming"
          ? listUpcomingReviews(user.id, params.page)
          : listDoneReviews(user.id, params.page),
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ReviewList />
    </HydrationBoundary>
  );
}
