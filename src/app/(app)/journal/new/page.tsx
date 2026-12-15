import type { Metadata, Viewport } from "next";

import { JournalForm } from "@/features/journal/journal-form";

export const metadata: Metadata = { title: "새 기록" };

// 모바일 키보드가 열리면 화면을 줄여 에디터 서식 도구가 키보드 위에 보이게 한다(D49).
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function NewJournalPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col px-5 pb-10">
      <h1 className="sr-only">새 기록</h1>
      <JournalForm />
    </main>
  );
}
