"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/lib/auth/client";

/** 테스트 계정 상단 고정 배너(docs/decisions.md D38, SCREENS.md §0). */
export function DemoBanner() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  // 가입은 테스트 계정 세션을 끝낸 뒤 진행한다. 테스트 계정 캐시가 새 계정 화면에 남지 않게 비운다.
  async function goToSignUp() {
    setPending(true);
    await authClient.signOut();
    queryClient.clear();
    router.push("/signup");
    router.refresh();
  }

  return (
    <div
      role="status"
      className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-selected px-4 py-2 text-center text-[13px] text-text"
    >
      <span>테스트 계정으로 둘러보는 중이에요</span>
      <span aria-hidden className="text-text-subtle">
        ·
      </span>
      <span>데이터는 매일 초기화돼요</span>
      <span aria-hidden className="text-text-subtle">
        ·
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={goToSignUp}
        className="font-semibold text-action underline-offset-4 hover:underline disabled:opacity-50"
      >
        가입하기
      </button>
    </div>
  );
}
