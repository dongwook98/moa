import { describe, expect, it } from "vitest";

import { GET as calendarRoute } from "@/app/api/calendar/route";
import { db } from "@/lib/db";
import { isoDateToDbDate } from "@/lib/dates";
import type { CalendarMonth } from "@/server/services/calendar-view";

import {
  apiRequest,
  createTestUser,
  readJson,
  routeContext,
  type TestUser,
} from "./helpers";

type ErrorBody = { error: { code: string } };

const noParams = routeContext({});

async function getCalendar(user: TestUser | undefined, query: string) {
  return readJson<CalendarMonth & Partial<ErrorBody>>(
    await calendarRoute(
      apiRequest(`/api/calendar${query}`, { user }),
      noParams,
    ),
  );
}

let createdAtCounter = 0;
/** createdAt을 1초씩 늘려 같은 날 기록의 순서를 고정한다. */
async function seed(
  user: TestUser,
  studyDate: string,
  {
    durationMinutes = 30,
    categoryId = null,
  }: { durationMinutes?: number | null; categoryId?: string | null } = {},
) {
  createdAtCounter += 1;
  await db.journal.create({
    data: {
      userId: user.id,
      studyDate: isoDateToDbDate(studyDate),
      durationMinutes,
      categoryId,
      content: { type: "doc", version: 1, blocks: [] },
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, createdAtCounter)),
    },
  });
}

async function category(user: TestUser, color: string) {
  const { id } = await db.category.create({
    data: { userId: user.id, name: color, color },
  });
  return id;
}

describe("GET /api/calendar", () => {
  it("세션이 없으면 401", async () => {
    const res = await getCalendar(undefined, "?month=2026-12");
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("UNAUTHENTICATED");
  });

  it.each(["", "?month=2026-13", "?month=2026-1", "?month=2026-12-01"])(
    "month가 없거나 잘못되면 400 (%s)",
    async (query) => {
      const user = await createTestUser();
      const res = await getCalendar(user, query);
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("BAD_REQUEST");
    },
  );

  it("기록이 없는 달은 빈 days", async () => {
    const user = await createTestUser();
    const res = await getCalendar(user, "?month=2026-12");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ month: "2026-12", days: [] });
  });

  it("달 경계: 지난달 말일과 다음 달 1일은 빼고 1일·말일은 넣는다", async () => {
    const user = await createTestUser();
    await seed(user, "2026-11-30");
    await seed(user, "2026-12-01");
    await seed(user, "2026-12-31");
    await seed(user, "2027-01-01");

    const res = await getCalendar(user, "?month=2026-12");
    expect(res.body.days.map((day) => day.date)).toEqual([
      "2026-12-01",
      "2026-12-31",
    ]);
  });

  it("윤년 2월 29일을 포함한다", async () => {
    const user = await createTestUser();
    await seed(user, "2028-02-29");
    await seed(user, "2028-03-01");

    const res = await getCalendar(user, "?month=2028-02");
    expect(res.body.days.map((day) => day.date)).toEqual(["2028-02-29"]);
  });

  it("날짜별 개수·학습 시간 합계·분야 색(기록 순서대로 최대 3개)", async () => {
    const user = await createTestUser();
    const sage = await category(user, "sage");
    const sky = await category(user, "sky");
    // 같은 날은 최근에 만든 기록이 먼저(docs/API.md §4)
    await seed(user, "2026-12-11", { durationMinutes: 30, categoryId: sage });
    await seed(user, "2026-12-11", { durationMinutes: null });
    await seed(user, "2026-12-11", { durationMinutes: 45, categoryId: sky });
    await seed(user, "2026-12-11", { durationMinutes: 15, categoryId: sage });
    await seed(user, "2026-12-03", { durationMinutes: null });

    const res = await getCalendar(user, "?month=2026-12");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      month: "2026-12",
      days: [
        {
          date: "2026-12-03",
          count: 1,
          totalMinutes: 0,
          categoryColors: ["none"],
        },
        {
          date: "2026-12-11",
          count: 4,
          totalMinutes: 90,
          categoryColors: ["sage", "sky", "none"],
        },
      ],
    });
  });

  it("다른 사용자의 기록은 세지 않는다", async () => {
    const me = await createTestUser();
    const other = await createTestUser();
    await seed(other, "2026-12-11");
    await seed(other, "2026-12-12");
    await seed(me, "2026-12-11", { durationMinutes: 20 });

    const res = await getCalendar(me, "?month=2026-12");
    expect(res.body.days).toEqual([
      {
        date: "2026-12-11",
        count: 1,
        totalMinutes: 20,
        categoryColors: ["none"],
      },
    ]);
  });
});
