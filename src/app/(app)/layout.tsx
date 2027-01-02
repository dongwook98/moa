import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/app-shell/app-shell";
import { DemoBanner } from "@/features/demo/demo-banner";
import { requireUser } from "@/lib/auth/session";

// 비공개 페이지는 검색엔진 색인을 막는다(TECH_SPEC §10).
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * 로그인 사용자 전용 영역. proxy.ts의 쿠키 확인 뒤 서버에서 세션을 다시 확인한다.
 * 세션은 요청마다 달라서 Suspense 안에서 읽는다(cacheComponents). 앱 셸은 세션과 무관해 밖에 둔다.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <AppShell>
        <Suspense>
          <SessionGate>{children}</SessionGate>
        </Suspense>
      </AppShell>
    </div>
  );
}

async function SessionGate({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <>
      {user.isDemo ? <DemoBanner /> : null}
      {children}
    </>
  );
}
