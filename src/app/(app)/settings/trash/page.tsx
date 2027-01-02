import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { trashQueries } from "@/features/trash/queries";
import { TrashList, TrashListSkeleton } from "@/features/trash/trash-list";
import { requireUser } from "@/lib/auth/session";
import { parseTrashPage } from "@/lib/validations/trash";
import { getQueryClient } from "@/lib/query/get-query-client";
import { listTrash } from "@/server/services/trash-service";

export const metadata: Metadata = { title: "휴지통" };

/** SCREENS §12 */
export default function TrashPage({
  searchParams,
}: PageProps<"/settings/trash">) {
  return (
    <PageContainer>
      <PageHeader title="휴지통" />
      <Suspense fallback={<TrashListSkeleton />}>
        <PrefetchedTrashList searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

/** 서버에서 service를 직접 불러 해당 페이지를 채운다(TECH_SPEC §6). */
async function PrefetchedTrashList({
  searchParams,
}: Pick<PageProps<"/settings/trash">, "searchParams">) {
  const user = await requireUser("/settings/trash");
  const { page: rawPage } = await searchParams;
  const page = parseTrashPage(typeof rawPage === "string" ? rawPage : null);

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: trashQueries.list(page).queryKey,
    queryFn: () => listTrash(user.id, page),
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <TrashList />
    </HydrationBoundary>
  );
}
