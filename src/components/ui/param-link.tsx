"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

type ParamLinkProps = Omit<
  ComponentProps<typeof Link>,
  "href" | "onNavigate" | "prefetch" | "scroll"
> & {
  href: string;
  /** 이동한 뒤 맨 위로 올린다(페이지 번호) */
  scrollToTop?: boolean;
};

/**
 * 같은 화면에서 검색 파라미터만 바꾸는 링크(탭·월·페이지).
 * history API로 URL만 바꾸면 useSearchParams가 따라오고 바뀐 key로 Route Handler를 부른다.
 * 서버 컴포넌트를 다시 그리지 않으므로 결과 영역이 바로 스켈레톤이 된다(D84).
 * 새 탭으로 열기 같은 브라우저 동작은 href로 그대로 된다.
 */
export function ParamLink({
  href,
  scrollToTop = false,
  ...props
}: ParamLinkProps) {
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      scroll={false}
      onNavigate={(event) => {
        event.preventDefault();
        window.history.pushState(null, "", href);
        if (scrollToTop) window.scrollTo(0, 0);
      }}
    />
  );
}
