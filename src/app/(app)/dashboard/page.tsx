import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { LogoutButton } from "@/features/auth/logout-button";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "대시보드" };

/** 임시 대시보드. 실제 화면은 TASK-011에서 만든다. */
export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-10">
      <Suspense
        fallback={
          <div className="h-9 w-56 animate-pulse rounded-lg bg-surface-soft" />
        }
      >
        <Greeting />
      </Suspense>
      <p className="text-text-muted">
        곧 오늘의 학습 현황을 여기에서 보여 드릴게요.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href="/journal" className={buttonVariants()}>
          기록 보기
        </Link>
        <LogoutButton />
      </div>
    </main>
  );
}

async function Greeting() {
  const user = await requireUser("/dashboard");
  return (
    <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
      {user.name}님, 반가워요
    </h1>
  );
}
