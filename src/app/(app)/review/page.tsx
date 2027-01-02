import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { parseReviewParams } from "@/features/review/params";
import { reviewQueries, type ReviewListData } from "@/features/review/queries";
import { ListSkeleton, ReviewList } from "@/features/review/review-list";
import type { ReviewTab } from "@/lib/validations/review";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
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
  const params = parseReviewParams(await searchParams);

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery<ReviewListData[ReviewTab]>({
    queryKey: reviewQueries.list(params.tab, params.page).queryKey,
    // 탭마다 응답 형식이 달라 key의 tab으로 구분한다. 데이터 형식은 ReviewListData 합집합으로 맞춘다.
    queryFn: () =>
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
