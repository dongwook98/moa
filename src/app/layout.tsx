import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "moa", template: "%s · moa" },
  description:
    "작은 배움이 모여 나만의 성장이 돼요. 기록하고, 복습하고, 성장을 확인하는 학습 다이어리.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes가 html에 class를 붙이므로 하이드레이션 경고를 막는다.
    <html lang="ko" suppressHydrationWarning className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
