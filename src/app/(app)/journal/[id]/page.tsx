import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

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
    <main className="mx-auto flex w-full max-w-3xl flex-col px-5 py-6 sm:py-8">
      <Suspense fallback={<DetailSkeleton />}>
        <PrefetchedJournalDetail params={params} />
      </Suspense>
    </main>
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
      <div className="h-11 w-24 animate-pulse rounded-lg bg-surface-soft" />
      <div className="h-9 w-2/3 animate-pulse rounded-lg bg-surface-soft" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-28 animate-pulse rounded-xl bg-surface-soft" />
        <div className="h-28 animate-pulse rounded-xl bg-surface-soft" />
      </div>
      <div className="h-40 animate-pulse rounded-xl bg-surface-soft" />
    </div>
  );
}
