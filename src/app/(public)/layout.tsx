import Link from "next/link";

import { Mascot } from "@/components/mascot/mascot";

/** 로그인·가입·재설정 화면. 데스크톱은 좌측 모아 패널 + 우측 폼, 모바일은 작은 모아 + 폼(SCREENS.md §2). */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 bg-canvas lg:p-6">
      <aside className="hidden flex-1 flex-col items-center justify-center gap-6 rounded-2xl bg-surface-soft p-12 text-center lg:flex">
        <Mascot size="lg" preload />
        <div className="flex flex-col gap-2">
          <p className="text-[21px] leading-[1.4] font-semibold">
            오늘도 만나서 반가워요!
          </p>
          <p className="text-text-muted">작은 배움 하나를 함께 모아볼까요?</p>
        </div>
      </aside>
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col items-center gap-3 lg:hidden">
            <Mascot size="sm" preload />
          </div>
          <Link
            href="/"
            className="self-center text-[17px] font-bold tracking-tight lg:self-start"
          >
            moa
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
