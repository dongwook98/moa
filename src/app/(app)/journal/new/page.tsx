import type { Metadata } from "next";

import { JournalForm } from "@/features/journal/journal-form";

export const metadata: Metadata = { title: "새 기록" };

export default function NewJournalPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col px-5 pb-10">
      <h1 className="sr-only">새 기록</h1>
      <JournalForm />
    </main>
  );
}
