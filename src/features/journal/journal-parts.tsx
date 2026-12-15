import type { CategoryColor } from "@/lib/categories";
import { cn } from "@/lib/utils";
import type {
  CategoryRef,
  JournalSummary,
  TagRef,
} from "@/server/services/journal-view";

import { reviewStatus, UNDERSTANDING_LABELS } from "./format";

/** Tailwind가 클래스를 찾을 수 있도록 토큰 키마다 전체 클래스 이름을 둔다. */
export const CATEGORY_DOT: Record<CategoryColor | "none", string> = {
  sage: "bg-category-sage",
  peach: "bg-category-peach",
  honey: "bg-category-honey",
  sky: "bg-category-sky",
  lavender: "bg-category-lavender",
  rose: "bg-category-rose",
  teal: "bg-category-teal",
  clay: "bg-category-clay",
  none: "bg-category-none",
};

/** 분야 색 점 + 이름. 이름은 항상 text 색(DESIGN §2.5). */
export function CategoryLabel({ category }: { category: CategoryRef | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-text">
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          CATEGORY_DOT[category?.color ?? "none"],
        )}
      />
      {category?.name ?? "미분류"}
    </span>
  );
}

/** 이해도 5칸 점. 색만으로 전달하지 않도록 레이블을 함께 읽어 준다. */
export function UnderstandingDots({ level }: { level: number | null }) {
  const label =
    level === null
      ? "이해도 미입력"
      : `이해도 ${level}/5 ${UNDERSTANDING_LABELS[level]}`;
  return (
    <span role="img" aria-label={label} className="inline-flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={cn(
            "size-2 rounded-full",
            level !== null && n <= level ? "bg-brand" : "bg-border",
          )}
        />
      ))}
    </span>
  );
}

export function Chip({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full bg-surface-soft px-2.5 text-[13px] text-text",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** 태그는 max개까지 보이고 나머지는 +N */
export function TagList({ tags, max }: { tags: TagRef[]; max?: number }) {
  if (tags.length === 0) return null;
  const shown = max === undefined ? tags : tags.slice(0, max);
  const hidden = tags.length - shown.length;
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {shown.map((tag) => (
        <Chip key={tag.id}>#{tag.name}</Chip>
      ))}
      {hidden > 0 ? <Chip className="text-text-muted">+{hidden}</Chip> : null}
    </span>
  );
}

const REVIEW_TONE = {
  none: "bg-surface-soft text-text-muted",
  upcoming: "bg-surface-soft text-text",
  overdue: "bg-warning-bg text-warning",
} as const;

export function ReviewChip({ review }: { review: JournalSummary["review"] }) {
  const status = reviewStatus(review);
  return <Chip className={REVIEW_TONE[status.tone]}>{status.label}</Chip>;
}
