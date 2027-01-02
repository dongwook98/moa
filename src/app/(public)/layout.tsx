import Link from "next/link";

import { Mascot } from "@/components/mascot/mascot";

/** 로그인·가입·재설정 화면. 데스크톱은 좌측 모아 패널 + 우측 폼, 모바일은 작은 모아 + 폼(SCREENS.md §2). */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 bg-canvas lg:p-6">
      <aside className="hidden flex-1 flex-col items-center justify-center gap-6 rounded-2xl bg-surface-soft p-12 text-center lg:flex">
        {/* 데스크톱 LCP라 우선순위를 낮추지 않는다. 화면 폭마다 숨는 마스코트가 있어 preload는 쓰지 않는다. */}
        <Mascot size="lg" loading="eager" />
        <div className="flex flex-col gap-2">
          <p className="text-section font-semibold">오늘도 만나서 반가워요!</p>
          <p className="text-text-muted">작은 배움 하나를 함께 모아볼까요?</p>
        </div>
      </aside>
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col items-center gap-3 lg:hidden">
            {/* 데스크톱에서 숨으므로 React가 preload를 자동으로 붙이지 않게 우선순위를 낮춘다. */}
            <Mascot size="sm" loading="eager" fetchPriority="low" />
          </div>
          <Link
            href="/"
            className="-mx-2 -my-2 inline-flex min-h-11 items-center self-center px-2 text-card-title font-bold tracking-tight lg:self-start"
          >
            moa
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
