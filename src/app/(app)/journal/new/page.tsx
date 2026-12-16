import type { Metadata, Viewport } from "next";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-container";
import { JournalForm } from "@/features/journal/journal-form";
import { isISODate } from "@/lib/dates";

export const metadata: Metadata = { title: "새 기록" };

// 모바일 키보드가 열리면 화면을 줄여 에디터 서식 도구가 키보드 위에 보이게 한다(D49).
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function NewJournalPage({
  searchParams,
}: PageProps<"/journal/new">) {
  return (
    // data-editor: 앱 셸이 하단 탭 바를 숨긴다(DESIGN §8).
    // 에디터는 맨 위에 고정 바가 붙어 위쪽 여백을 두지 않는다.
    <PageContainer data-editor width="wide" className="pt-0 pb-10 sm:pt-0">
      <h1 className="sr-only">새 기록</h1>
      <Suspense>
        <NewJournalForm searchParams={searchParams} />
      </Suspense>
    </PageContainer>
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
