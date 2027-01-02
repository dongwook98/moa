import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { LogoutButton } from "@/features/auth/logout-button";
import {
  DashboardSkeleton,
  DashboardView,
} from "@/features/dashboard/dashboard-view";
import { dashboardQueries } from "@/features/dashboard/queries";
import { VerifyEmailNotice } from "@/features/dashboard/verify-email-notice";
import { requireUser } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/query/get-query-client";
import { getDashboard } from "@/server/services/dashboard-service";

export const metadata: Metadata = { title: "대시보드" };

/** SCREENS §3 */
export default function DashboardPage() {
  return (
    <PageContainer width="wide">
      {/* 앱 셸(TASK-014)·설정(TASK-012)이 생기기 전까지 로그아웃 입구를 여기에 둔다. */}
      <PageHeader title="대시보드" actions={<LogoutButton />} />
      <Suspense fallback={<DashboardSkeleton />}>
        <PrefetchedDashboard />
      </Suspense>
    </PageContainer>
  );
}

/** 서버에서 service를 직접 불러 채운다(TECH_SPEC §6). */
async function PrefetchedDashboard() {
  const user = await requireUser("/dashboard");

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: dashboardQueries.all().queryKey,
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
