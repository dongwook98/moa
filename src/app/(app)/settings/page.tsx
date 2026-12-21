import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { categoryKeys } from "@/features/category/queries";
import { meKeys } from "@/features/settings/queries";
import {
  SettingsSkeleton,
  SettingsView,
} from "@/features/settings/settings-view";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { listCategories } from "@/server/services/category-service";
import { getLinkedProviders, getMe } from "@/server/services/me-service";

export const metadata: Metadata = { title: "설정" };

/** SCREENS §10 */
export default function SettingsPage() {
  return (
    <PageContainer>
      <PageHeader title="설정" />
      <Suspense fallback={<SettingsSkeleton />}>
        <PrefetchedSettings />
      </Suspense>
    </PageContainer>
  );
}

/** 서버에서 service를 직접 불러 계정 정보를 채운다(TECH_SPEC §6). */
async function PrefetchedSettings() {
  const user = await requireUser("/settings");
  const queryClient = getQueryClient();
  const [linkedProviders] = await Promise.all([
    getLinkedProviders(user.id),
    queryClient.prefetchQuery({
      queryKey: meKeys.all,
      queryFn: () => getMe(user.id),
    }),
    queryClient.prefetchQuery({
      queryKey: categoryKeys.all,
      queryFn: () => listCategories(user.id),
    }),
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SettingsView linkedProviders={linkedProviders} />
    </HydrationBoundary>
  );
}
