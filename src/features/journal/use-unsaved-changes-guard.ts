"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

/** 링크 클릭에서 가로챌지 판단하는 데 필요한 값만 모은 것(DOM 없이 테스트하려고). */
export type LinkClick = {
  href: string;
  target: string;
  download: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
};

/**
 * 이 클릭이 지금 화면을 떠나는 앱 안 이동이면 이동할 경로를, 아니면 null을 돌려준다.
 * 새 탭·다운로드·외부 링크(beforeunload가 막음)·같은 화면 안 이동은 가로채지 않는다.
 */
export function interceptedHref(
  click: LinkClick,
  currentHref: string,
): string | null {
  if (click.defaultPrevented || click.button !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) {
    return null;
  }
  if (click.download) return null;
  if (click.target !== "" && click.target !== "_self") return null;

  const current = new URL(currentHref);
  const next = new URL(click.href, current);
  if (next.origin !== current.origin) return null;
  if (next.pathname === current.pathname && next.search === current.search) {
    return null;
  }
  return `${next.pathname}${next.search}${next.hash}`;
}

/**
 * 미저장 변경이 있으면 새로고침·탭 닫기(beforeunload)와 앱 안 링크 클릭을 막는다.
 * 링크 클릭은 pendingHref에 담아 두고, 확인 다이얼로그에서 confirmLeave·cancelLeave로 처리한다.
 * App Router에는 라우트 변경 이벤트가 없어 브라우저 뒤로가기는 막지 않는다.
 */
export function useUnsavedChangesGuard(dirty: boolean) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;

    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      // 오래된 Chromium은 returnValue가 있어야 확인 창을 띄운다.
      event.returnValue = "";
    }

    function onClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const href = interceptedHref(
        {
          href: anchor.href,
          target: anchor.target,
          download: anchor.hasAttribute("download"),
          button: event.button,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          defaultPrevented: event.defaultPrevented,
        },
        window.location.href,
      );
      if (href === null) return;
      // capture 단계에서 멈춰 Next.js Link의 onClick까지 가지 않게 한다.
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(href);
    }

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  const confirmLeave = useCallback(() => {
    if (pendingHref !== null) router.push(pendingHref);
    setPendingHref(null);
  }, [pendingHref, router]);

  const cancelLeave = useCallback(() => setPendingHref(null), []);

  return { pendingHref, confirmLeave, cancelLeave };
}
