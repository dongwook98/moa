import type { DailyPoint } from "./analytics-aggregate";
import type { JournalSummary } from "./journal-view";

/** GET /api/dashboard 응답. docs/API.md §7 */
export type Dashboard = {
  /** 기록 0개 */
  isNewUser: boolean;
  today: { minutes: number; count: number };
  /** daily는 이번 주 월~일 7칸 */
  week: { minutes: number; daily: DailyPoint[] };
  review: { todayCount: number; overdueCount: number; top: JournalSummary[] };
  recent: JournalSummary[];
};
