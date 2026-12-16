import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { Skeleton } from "@/components/ui/skeleton";
import { JournalDetail } from "@/features/journal/journal-detail";
import { journalKeys } from "@/features/journal/queries";
import { loadJournalOr404 } from "@/features/journal/server";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";

// 브라우저 탭·방문 기록에 학습 내용이 남지 않도록 기록 제목을 페이지 제목에 넣지 않는다.
export const metadata: Metadata = { title: "기록" };

export default function JournalDetailPage({
  params,
}: PageProps<"/journal/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<DetailSkeleton />}>
        <PrefetchedJournalDetail params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function PrefetchedJournalDetail({
  params,
}: Pick<PageProps<"/journal/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser(`/journal/${id}`);
  const journal = await loadJournalOr404(user.id, id);

  const queryClient = getQueryClient();
  queryClient.setQueryData(journalKeys.detail(id), journal);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <JournalDetail id={id} />
    </HydrationBoundary>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-6">
      <Skeleton className="h-11 w-24" />
      <Skeleton className="h-9 w-2/3" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}
