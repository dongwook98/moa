import Link from "next/link";

import { HeaderSignInLink } from "@/features/landing/landing-cta";

/** 소개·개인정보처리방침·이용약관이 함께 쓰는 헤더와 푸터(SCREENS.md §1). 모두 SSG다. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col bg-canvas break-keep">
      <header className="mx-auto flex w-full max-w-wide items-center justify-between px-5 py-3">
        <Link
          href="/"
          className="inline-flex min-h-11 min-w-11 items-center text-card-title font-bold tracking-tight"
        >
          moa
        </Link>
        <HeaderSignInLink />
      </header>
      {children}
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-wide flex-col gap-2 px-5 py-6 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="약관" className="flex gap-4">
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center text-caption text-text-muted hover:text-text"
            >
              개인정보처리방침
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-11 items-center text-caption text-text-muted hover:text-text"
            >
              이용약관
            </Link>
          </nav>
          <p className="text-caption text-text-muted">© 2026 moa</p>
        </div>
      </footer>
    </div>
  );
}
