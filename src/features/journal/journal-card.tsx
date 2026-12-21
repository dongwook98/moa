import Link from "next/link";

import { cardStyles } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { splitByQuery } from "@/lib/search-snippet";
import type { JournalSummary } from "@/server/services/journal-view";

import { formatDuration, formatStudyDate } from "./format";
import {
  CategoryLabel,
  ReviewChip,
  TagList,
  UnderstandingDots,
} from "./journal-parts";

/**
 * SCREENS §4 기록 카드. snippet(검색 중 본문에서 일치한 부분)을 넘기면 제목 아래에 한 줄로 보여 주고
 * query와 일치하는 글자를 강조한다. 다른 화면에서는 넘기지 않는다.
 */
export function JournalCard({
  journal,
  snippet,
  query,
}: {
  journal: JournalSummary;
  snippet?: string | null;
  query?: string;
}) {
  return (
    <Link
      href={`/journal/${journal.id}`}
      className={cn(
        cardStyles,
        "block transition-colors outline-none hover:bg-surface-soft/60 focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
        <CategoryLabel category={journal.category} />
        <span aria-hidden>·</span>
        <time dateTime={journal.studyDate}>
          {formatStudyDate(journal.studyDate)}
        </time>
      </div>
      <h2 className="mt-2 line-clamp-2 text-card-title font-semibold text-text">
        {journal.title || <span className="text-text-muted">제목 없음</span>}
      </h2>
      {snippet ? (
        <p className="mt-1 line-clamp-2 break-keep text-body text-text-muted">
          {splitByQuery(snippet, query ?? "").map((segment, index) =>
            segment.match ? (
              <mark
                key={index}
                className="rounded-sm bg-selected px-1 text-text"
              >
                {segment.text}
              </mark>
            ) : (
              segment.text
            ),
          )}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-caption text-text-muted">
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
