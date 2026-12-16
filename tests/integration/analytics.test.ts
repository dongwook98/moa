import { describe, expect, it } from "vitest";

import { GET as analyticsRoute } from "@/app/api/analytics/route";
import { db } from "@/lib/db";
import type { ISODate } from "@/lib/dates";
import type { Analytics } from "@/server/services/analytics-aggregate";

import {
  apiRequest,
  createTestUser,
  readJson,
  routeContext,
  type TestUser,
} from "./helpers";
import { insertJournal } from "./factories";

type Res<T> = T & { error?: { code: string } };

async function getAnalytics(user: TestUser | undefined, query: string) {
  return readJson<Res<Analytics>>(
    await analyticsRoute(
      apiRequest(`/api/analytics${query}`, { user }),
      routeContext({}),
    ),
  );
}

async function signedUpOn(user: TestUser, date: ISODate) {
  await db.user.update({
    where: { id: user.id },
    data: { createdAt: new Date(`${date}T09:00:00+09:00`) },
  });
}

const custom = (from: ISODate, to: ISODate) =>
  `?preset=custom&from=${from}&to=${to}`;

describe("GET /api/analytics", () => {
  it("세션이 없으면 401", async () => {
    const res = await getAnalytics(undefined, "");
    expect(res.status).toBe(401);
  });

  it("잘못된 쿼리는 400", async () => {
    const user = await createTestUser();
    for (const query of [
      "?preset=year",
      "?preset=custom&from=2026-12-01",
      custom("2026-12-10", "2026-12-01"),
      custom("2025-01-01", "2026-01-02"),
    ]) {
      const res = await getAnalytics(user, query);
      expect(res.status, query).toBe(400);
      expect(res.body.error?.code).toBe("BAD_REQUEST");
    }
  });

  it("테스트 데이터의 기대 집계값과 일치한다", async () => {
    const user = await createTestUser();
    await signedUpOn(user, "2026-11-01");
    const react = await db.category.create({
      data: { userId: user.id, name: "React", color: "sky" },
    });
    const algo = await db.category.create({
      data: { userId: user.id, name: "알고리즘", color: "peach" },
    });

    // 이번 기간 2026-12-10 ~ 12-12
    await insertJournal(user, {
      studyDate: "2026-12-10",
      durationMinutes: 90,
      categoryId: react.id,
    });
    await insertJournal(user, { studyDate: "2026-12-10", durationMinutes: 30 });
    await insertJournal(user, {
      studyDate: "2026-12-12",
      durationMinutes: 60,
      categoryId: algo.id,
    });
    await insertJournal(user, {
      studyDate: "2026-12-12",
      durationMinutes: null,
      categoryId: react.id,
    }); // 시간 미입력
    // 이전 기간 2026-12-07 ~ 12-09
    await insertJournal(user, {
      studyDate: "2026-12-08",
      durationMinutes: 45,
      categoryId: react.id,
    });
    await insertJournal(user, {
      studyDate: "2026-12-09",
      durationMinutes: null,
    });
    // 범위 밖
    await insertJournal(user, {
      studyDate: "2026-12-06",
      durationMinutes: 600,
      categoryId: react.id,
    });
    await insertJournal(user, {
      studyDate: "2026-12-13",
      durationMinutes: 600,
      categoryId: algo.id,
    });

    // 다른 사용자의 기록은 섞이지 않는다.
    const other = await createTestUser();
    const otherCategory = await db.category.create({
      data: { userId: other.id, name: "React", color: "rose" },
    });
    await insertJournal(other, {
      studyDate: "2026-12-10",
      durationMinutes: 999,
      categoryId: otherCategory.id,
    });
    await insertJournal(other, {
      studyDate: "2026-12-11",
      durationMinutes: 999,
    });

    const res = await getAnalytics(user, custom("2026-12-10", "2026-12-12"));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      range: { from: "2026-12-10", to: "2026-12-12" },
      previousRange: { from: "2026-12-07", to: "2026-12-09" },
      totals: { minutes: 180, studyDays: 2, count: 4 },
      previous: { minutes: 45, studyDays: 2, count: 2 },
      daily: [
        { date: "2026-12-10", minutes: 120, count: 2 },
        { date: "2026-12-11", minutes: 0, count: 0 },
        { date: "2026-12-12", minutes: 60, count: 2 },
      ],
      byCategory: [
        {
          category: { id: react.id, name: "React", color: "sky" },
          minutes: 90,
          ratio: 0.5,
          count: 2,
        },
        {
          category: { id: algo.id, name: "알고리즘", color: "peach" },
          minutes: 60,
          ratio: 0.333,
          count: 1,
        },
        { category: null, minutes: 30, ratio: 0.167, count: 1 },
      ],
    });
  });

  it("이전 기간 전체가 가입 전이면 previous는 null", async () => {
    const user = await createTestUser();
    await signedUpOn(user, "2026-12-10");
    await insertJournal(user, { studyDate: "2026-12-10", durationMinutes: 30 });

    const allBefore = await getAnalytics(
      user,
      custom("2026-12-10", "2026-12-12"),
    );
    expect(allBefore.body.previous).toBeNull();
    expect(allBefore.body.totals).toEqual({
      minutes: 30,
      studyDays: 1,
      count: 1,
    });

    // 이전 기간의 마지막 날이 가입일이면 비교한다(값이 0이어도).
    const overlapping = await getAnalytics(
      user,
      custom("2026-12-11", "2026-12-12"),
    );
    expect(overlapping.body.previous).toEqual({
      minutes: 30,
      studyDays: 1,
      count: 1,
    });
  });

  it("프리셋 기본값은 이번 주(월~일)", async () => {
    const user = await createTestUser();
    const res = await getAnalytics(user, "");
    expect(res.status).toBe(200);
    expect(res.body.daily).toHaveLength(7);
    expect(new Date(`${res.body.range.from}T00:00:00Z`).getUTCDay()).toBe(1);
    // 방금 가입했으므로 지난주는 전부 가입 전
    expect(res.body.previous).toBeNull();
  });
});
