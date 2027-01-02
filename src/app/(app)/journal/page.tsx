import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import {
  JournalList,
  JournalListSkeleton,
} from "@/features/journal/journal-list";
import { parseListParams } from "@/features/journal/list-params";
import { journalQueries } from "@/features/journal/queries";
import { ViewSwitch } from "@/features/journal/view-switch";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { cn } from "@/lib/utils";
import { listJournals } from "@/server/services/journal-service";

export const metadata: Metadata = { title: "기록" };

/** SCREENS §4. */
export default function JournalListPage({
  searchParams,
}: PageProps<"/journal">) {
  return (
    <PageContainer>
      <PageHeader
        title="기록"
        beside={<ViewSwitch current="list" />}
        actions={
          <Link
            href="/journal/new"
            className={cn(buttonVariants(), "max-lg:hidden")}
          >
            <Plus aria-hidden />새 기록
          </Link>
        }
      />
      <Suspense fallback={<JournalListSkeleton />}>
        <PrefetchedJournalList searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

/** 서버에서 service를 직접 불러 첫 페이지를 채운다(TECH_SPEC §6). */
async function PrefetchedJournalList({
  searchParams,
}: Pick<PageProps<"/journal">, "searchParams">) {
  const user = await requireUser("/journal");
  const params = parseListParams(await searchParams);

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: journalQueries.list(params).queryKey,
    queryFn: () => listJournals(user.id, params),
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <JournalList />
    </HydrationBoundary>
  );
}
