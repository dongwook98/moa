import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import {
  FOCUS_RING,
  SidebarNav,
  SidebarNavList,
  TabBarNav,
  TabBarNavList,
} from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

/**
 * 로그인 사용자 영역의 앱 셸(DESIGN §8, SCREENS §0).
 * 데스크톱(≥1024) 사이드바, 태블릿(640~1023) 아이콘 사이드바, 모바일(<640) 하단 탭 바.
 *
 * 에디터 화면은 키보드와 겹치지 않도록 탭 바를 숨긴다. 경로 대신 페이지의 `data-editor` 표식을
 * CSS `:has()`로 읽어서, 동적 라우트 프리렌더에서도 탭 바가 잠깐 보였다 사라지지 않는다.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="group/shell flex flex-1">
      <a
        href="#main-content"
        className={cn(
          "fixed top-2 left-2 z-50 -translate-y-20 rounded-lg bg-paper px-4 py-3 font-semibold shadow-raised focus-visible:translate-y-0",
          FOCUS_RING,
        )}
      >
        본문으로 건너뛰기
      </a>
      <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col gap-5 border-r bg-paper px-3 py-6 sm:flex lg:w-[248px] lg:px-4">
        <Link
          href="/dashboard"
          className={cn(
            "self-center rounded-md px-2 text-[22px] font-extrabold tracking-[-0.5px] lg:self-start lg:text-2xl",
            FOCUS_RING,
          )}
        >
          moa
        </Link>
        <Link
          href="/journal/new"
          title="새 기록"
          className={cn(
            "flex h-11 items-center justify-center gap-1.5 rounded-lg bg-action font-semibold text-action-fg hover:bg-action-hover",
            FOCUS_RING,
          )}
        >
          <Plus aria-hidden className="size-5" />
          <span className="sr-only lg:not-sr-only">새 기록</span>
        </Link>
        <nav aria-label="주요 메뉴">
          <Suspense fallback={<SidebarNavList active={null} />}>
            <SidebarNav />
          </Suspense>
        </nav>
        <div className="mt-auto flex justify-center lg:justify-start lg:px-1">
          <ThemeToggle className={FOCUS_RING} />
        </div>
      </aside>
      <div
        id="main-content"
        tabIndex={-1}
        className="flex min-w-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] outline-none group-has-[[data-editor]]/shell:pb-0 sm:pb-0"
      >
        {children}
      </div>
      <nav
        aria-label="주요 메뉴"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-paper pb-[env(safe-area-inset-bottom)] group-has-[[data-editor]]/shell:hidden sm:hidden"
      >
        <Suspense fallback={<TabBarNavList active={null} />}>
          <TabBarNav />
        </Suspense>
      </nav>
    </div>
  );
}
