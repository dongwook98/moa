import type { Metadata, Viewport } from "next";
import { Suspense } from "react";

import { JournalForm } from "@/features/journal/journal-form";
import { loadJournalOr404 } from "@/features/journal/server";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "기록 수정" };

// 모바일 키보드가 열리면 화면을 줄여 에디터 서식 도구가 키보드 위에 보이게 한다(D49).
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function EditJournalPage({
  params,
}: PageProps<"/journal/[id]/edit">) {
  return (
    // data-editor: 앱 셸이 하단 탭 바를 숨긴다(DESIGN §8).
    <main
      data-editor
      className="mx-auto flex w-full max-w-5xl flex-col px-5 pb-10"
    >
      <h1 className="sr-only">기록 수정</h1>
      <Suspense
        fallback={
          <div
            aria-busy
            className="mt-20 h-96 animate-pulse rounded-xl bg-surface-soft"
          />
        }
      >
        <EditForm params={params} />
      </Suspense>
    </main>
  );
}

async function EditForm({
  params,
}: Pick<PageProps<"/journal/[id]/edit">, "params">) {
  const { id } = await params;
  const user = await requireUser(`/journal/${id}/edit`);
  const journal = await loadJournalOr404(user.id, id);
  // 같은 기록을 다시 열면 새 값으로 폼을 처음부터 채운다.
  return <JournalForm key={journal.updatedAt} journal={journal} />;
}
