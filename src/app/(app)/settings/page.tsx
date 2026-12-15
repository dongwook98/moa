import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { meKeys } from "@/features/settings/queries";
import {
  SettingsSkeleton,
  SettingsView,
} from "@/features/settings/settings-view";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { getLinkedProviders, getMe } from "@/server/services/me-service";

export const metadata: Metadata = { title: "설정" };

/** SCREENS §10 */
export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8 sm:py-10">
      <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
        설정
      </h1>
      <Suspense fallback={<SettingsSkeleton />}>
        <PrefetchedSettings />
      </Suspense>
    </main>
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
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SettingsView linkedProviders={linkedProviders} />
    </HydrationBoundary>
  );
}
