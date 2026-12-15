import { addDays, startOfWeek, type ISODate } from "@/lib/dates";

type Upcoming = { review: { nextReviewDate: ISODate } | null };

export type UpcomingGroup<T> = { label: string; items: T[] };

/**
 * 예정 탭의 묶음(SCREENS §8): 이번 주 · 다음 주 · 이후. 주는 월요일 시작이다.
 * 항목은 예정일 오름차순으로 오므로 순서를 유지하고, 빈 묶음은 뺀다.
 */
export function groupUpcomingByWeek<T extends Upcoming>(
  items: T[],
  today: ISODate,
): UpcomingGroup<T>[] {
  const thisWeekEnd = addDays(startOfWeek(today), 6);
  const nextWeekEnd = addDays(thisWeekEnd, 7);
  const groups: UpcomingGroup<T>[] = [
    { label: "이번 주", items: [] },
    { label: "다음 주", items: [] },
    { label: "이후", items: [] },
  ];
  for (const item of items) {
    const date = item.review?.nextReviewDate;
    if (!date) continue;
    const index = date <= thisWeekEnd ? 0 : date <= nextWeekEnd ? 1 : 2;
    groups[index].items.push(item);
  }
  return groups.filter((group) => group.items.length > 0);
}
