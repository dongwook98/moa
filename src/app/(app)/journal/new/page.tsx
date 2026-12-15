import type { Metadata } from "next";
import { Suspense } from "react";

import { JournalForm } from "@/features/journal/journal-form";
import { isISODate } from "@/lib/dates";

export const metadata: Metadata = { title: "새 기록" };

export default function NewJournalPage({
  searchParams,
}: PageProps<"/journal/new">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col px-5 pb-10">
      <h1 className="sr-only">새 기록</h1>
      <Suspense>
        <NewJournalForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** ?date=YYYY-MM-DD가 있으면 그 날을 학습일 기본값으로 쓴다(캘린더에서 진입). */
async function NewJournalForm({
  searchParams,
}: Pick<PageProps<"/journal/new">, "searchParams">) {
  const { date } = await searchParams;
  const initialStudyDate =
    typeof date === "string" && isISODate(date) ? date : undefined;
  return <JournalForm initialStudyDate={initialStudyDate} />;
}
