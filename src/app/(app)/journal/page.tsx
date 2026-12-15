import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import {
  JournalList,
  JournalListSkeleton,
} from "@/features/journal/journal-list";
import { journalKeys } from "@/features/journal/queries";
import { ViewSwitch } from "@/features/journal/view-switch";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { journalListQuerySchema } from "@/lib/validations/journal";
import { listJournals } from "@/server/services/journal-service";

export const metadata: Metadata = { title: "기록" };

/** SCREENS §4. 필터는 TASK-007에서 만든다. */
export default function JournalListPage({
  searchParams,
}: PageProps<"/journal">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8 sm:py-10">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
            기록
          </h1>
          <ViewSwitch current="list" />
        </div>
        <Link href="/journal/new" className={buttonVariants()}>
          <Plus aria-hidden />새 기록
        </Link>
      </div>
      <Suspense fallback={<JournalListSkeleton />}>
        <PrefetchedJournalList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** 서버에서 service를 직접 불러 첫 페이지를 채운다(TECH_SPEC §6). */
async function PrefetchedJournalList({
  searchParams,
}: Pick<PageProps<"/journal">, "searchParams">) {
  const user = await requireUser("/journal");
  const { page } = await searchParams;
  const parsed = journalListQuerySchema.safeParse({
    page: typeof page === "string" ? page : undefined,
  });
  const params = parsed.success ? parsed.data : { page: 1 };

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: journalKeys.list(params),
    queryFn: () => listJournals(user.id, params),
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <JournalList />
    </HydrationBoundary>
  );
}
