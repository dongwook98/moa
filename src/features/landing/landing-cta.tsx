"use client";

import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { DemoSignInButton } from "@/features/demo/demo-sign-in-button";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

/**
 * 소개 화면은 SSG라 서버에서 세션을 모른다. 세션을 확인하기 전과 비로그인일 때는
 * 가입·체험 버튼을, 로그인 상태면 [대시보드로]를 보여준다(SCREENS.md §1).
 */
function useSignedIn() {
  const { data } = authClient.useSession();
  return Boolean(data);
}

/** 히어로와 하단에서 같이 쓰는 행동 버튼 */
export function LandingCta() {
  const signedIn = useSignedIn();

  if (signedIn) {
    return (
      <Link href="/dashboard" className={cn(buttonVariants(), "sm:w-48")}>
        대시보드로
      </Link>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-start">
      <Link href="/signup" className={cn(buttonVariants(), "sm:w-48")}>
        시작하기
      </Link>
      <DemoSignInButton next="/dashboard" className="sm:w-48" />
    </div>
  );
}

/** 상단 헤더의 [로그인]. 로그인 상태면 CTA가 [대시보드로]가 되므로 숨긴다. */
export function HeaderSignInLink() {
  const signedIn = useSignedIn();
  if (signedIn) return null;

  return (
    <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
      로그인
    </Link>
  );
}
