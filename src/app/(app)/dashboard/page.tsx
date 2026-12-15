import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { LogoutButton } from "@/features/auth/logout-button";
import {
  DashboardSkeleton,
  DashboardView,
} from "@/features/dashboard/dashboard-view";
import { dashboardKeys } from "@/features/dashboard/queries";
import { VerifyEmailNotice } from "@/features/dashboard/verify-email-notice";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { getDashboard } from "@/server/services/dashboard-service";

export const metadata: Metadata = { title: "대시보드" };

/** SCREENS §3 */
export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-5 py-8 sm:py-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
          대시보드
        </h1>
        {/* 앱 셸(TASK-014)·설정(TASK-012)이 생기기 전까지 로그아웃 입구를 여기에 둔다. */}
        <LogoutButton />
      </div>
      <Suspense fallback={<DashboardSkeleton />}>
        <PrefetchedDashboard />
      </Suspense>
    </main>
  );
}

/** 서버에서 service를 직접 불러 채운다(TECH_SPEC §6). */
async function PrefetchedDashboard() {
  const user = await requireUser("/dashboard");

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: dashboardKeys.all,
    queryFn: () => getDashboard(user.id),
  });
  return (
    <div className="flex flex-col gap-4">
      {user.emailVerified ? null : (
        <VerifyEmailNotice userId={user.id} email={user.email} />
      )}
      <HydrationBoundary state={dehydrate(queryClient)}>
        <DashboardView />
      </HydrationBoundary>
    </div>
  );
}
