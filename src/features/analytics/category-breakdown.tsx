import { formatDuration } from "@/features/journal/format";
import { CATEGORY_DOT, CategoryLabel } from "@/features/journal/journal-parts";
import type { CategoryShare } from "@/server/services/analytics-aggregate";

/** 0.001 단위 비율을 "33.3%"·"50%"로 */
export function formatRatio(ratio: number): string {
  return `${Number((ratio * 100).toFixed(1))}%`;
}

/** 분야별 학습 시간 비중 가로 막대 + 범례(SCREENS §9). 미분류 포함. */
export function CategoryBreakdown({ shares }: { shares: CategoryShare[] }) {
  const withMinutes = shares.filter((share) => share.minutes > 0);
  return (
    <div className="flex flex-col gap-4">
      {withMinutes.length > 0 && (
        <div
          role="img"
          aria-label={withMinutes
            .map(
              (share) =>
                `${share.category?.name ?? "미분류"} ${formatRatio(share.ratio)}`,
            )
            .join(", ")}
          className="flex h-3.5 gap-0.5 overflow-hidden rounded-full"
        >
          {withMinutes.map((share) => (
            <div
              key={share.category?.id ?? "none"}
              className={CATEGORY_DOT[share.category?.color ?? "none"]}
              style={{ width: `${share.ratio * 100}%` }}
            />
          ))}
        </div>
      )}
      <ul className="flex flex-col gap-2.5 text-[14px]">
        {shares.map((share) => (
          <li
            key={share.category?.id ?? "none"}
            className="flex items-center justify-between gap-3"
          >
            <span className="min-w-0 truncate">
              <CategoryLabel category={share.category} />
            </span>
            <span className="shrink-0 text-text-muted tabular-nums">
              {formatDuration(share.minutes)} · {formatRatio(share.ratio)} ·{" "}
              {share.count}개
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
