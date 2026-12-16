import type { Metadata, Viewport } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { Skeleton } from "@/components/ui/skeleton";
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
    // 에디터는 맨 위에 고정 바가 붙어 위쪽 여백을 두지 않는다.
    <PageContainer data-editor width="wide" className="pt-0 pb-10 sm:pt-0">
      <h1 className="sr-only">기록 수정</h1>
      <Suspense
        fallback={<Skeleton aria-busy className="mt-20 h-96 rounded-xl" />}
      >
        <EditForm params={params} />
      </Suspense>
    </PageContainer>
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
