"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

import { authClient } from "@/lib/auth/client";

const HEIGHT_VAR = "--demo-banner-height";

/**
 * 테스트 계정 상단 고정 배너(docs/decisions.md D38, SCREENS.md §0).
 * 화면 위에 고정하는 다른 요소가 배너 아래에 붙도록 실제 높이를 `--demo-banner-height`로 알린다.
 * 배너가 없으면 변수도 없으므로 쓰는 쪽은 `var(--demo-banner-height, 0px)`로 읽는다.
 */
export function DemoBanner() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);

  // 폭과 글자 크기에 따라 줄바꿈돼 높이가 달라지므로 고정값 대신 잰다.
  useLayoutEffect(() => {
    const banner = bannerRef.current;
    if (!banner) return;
    const root = document.documentElement;
    const update = () =>
      root.style.setProperty(
        HEIGHT_VAR,
        `${banner.getBoundingClientRect().height}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(banner);
    return () => {
      observer.disconnect();
      root.style.removeProperty(HEIGHT_VAR);
    };
  }, []);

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
      ref={bannerRef}
      role="status"
      className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-x-2 bg-selected px-4 pt-2 text-center sm:pt-0 text-caption text-text"
    >
      <span>테스트 계정으로 둘러보는 중이에요</span>
      <span aria-hidden className="text-text-subtle">
        ·
      </span>
      <span>데이터는 매일 초기화돼요</span>
      {/* 모바일에서는 [가입하기]가 다음 줄로 내려가므로 줄 끝에 점이 남지 않게 숨긴다. */}
      <span aria-hidden className="hidden text-text-subtle sm:inline">
        ·
      </span>
      {/* 터치 영역 44px(DESIGN.md §5) */}
      <button
        type="button"
        disabled={pending}
        onClick={goToSignUp}
        className="inline-flex min-h-11 items-center font-semibold text-link underline-offset-4 hover:underline disabled:opacity-50"
      >
        가입하기
      </button>
    </div>
  );
}
