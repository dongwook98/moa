import Link from "next/link";

import type { JournalSummary } from "@/server/services/journal-view";

import { formatDuration, formatStudyDate } from "./format";
import {
  CategoryLabel,
  ReviewChip,
  TagList,
  UnderstandingDots,
} from "./journal-parts";

/** SCREENS §4 기록 카드 */
export function JournalCard({ journal }: { journal: JournalSummary }) {
  return (
    <Link
      href={`/journal/${journal.id}`}
      className="block rounded-xl bg-paper p-5 shadow-card transition-colors outline-none hover:bg-surface-soft/60 focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-text-muted">
        <CategoryLabel category={journal.category} />
        <span aria-hidden>·</span>
        <time dateTime={journal.studyDate}>
          {formatStudyDate(journal.studyDate)}
        </time>
      </div>
      <h2 className="mt-2 line-clamp-2 text-[17px] leading-[1.45] font-semibold text-text">
        {journal.title || <span className="text-text-muted">제목 없음</span>}
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-text-muted">
        <span className="tabular-nums">
          {formatDuration(journal.durationMinutes)}
        </span>
        <UnderstandingDots level={journal.understanding.current} />
        <TagList tags={journal.tags} max={3} />
        <span className="ml-auto">
          <ReviewChip review={journal.review} />
        </span>
      </div>
    </Link>
  );
}
