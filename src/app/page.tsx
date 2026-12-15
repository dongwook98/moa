import Link from "next/link";

import { Mascot } from "@/components/mascot/mascot";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <Mascot size="lg" preload />
      <div className="flex flex-col gap-3">
        <h1 className="text-[36px] leading-[1.3] font-bold tracking-tight">
          moa
        </h1>
        <p className="text-text-muted">작은 배움이 모여 나만의 성장이 돼요</p>
      </div>
      {/* 임시 진입 버튼. 소개 화면 전체(SCREENS.md §1)는 아직 TASKS.md에 작업이 없다. */}
      <div className="flex gap-3">
        <Link href="/signup" className={buttonVariants()}>
          시작하기
        </Link>
        <Link
          href="/login"
          className={buttonVariants({ variant: "secondary" })}
        >
          로그인
        </Link>
      </div>
    </main>
  );
}
