import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as dashboardRoute } from "@/app/api/dashboard/route";
import { db } from "@/lib/db";
import { isoDateToDbDate, type ISODate } from "@/lib/dates";
import type { Dashboard } from "@/server/services/dashboard-service";

import {
  apiRequest,
  createTestUser,
  readJson,
  routeContext,
  type TestUser,
} from "./helpers";

type Res<T> = T & { error?: { code: string } };

// 2026-12-09(수) 00:30 KST. UTC로는 아직 12월 8일(화)이다. 이번 주는 12-07(월) ~ 12-13(일).
const NOW = new Date("2026-12-08T15:30:00.000Z");
const TODAY = "2026-12-09";
const WEEK = [
  "2026-12-07",
  "2026-12-08",
  "2026-12-09",
  "2026-12-10",
  "2026-12-11",
  "2026-12-12",
  "2026-12-13",
];

beforeEach(() => {
  // pg·타이머는 그대로 두고 Date만 고정한다.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

async function getDashboard(user: TestUser | undefined) {
  return readJson<Res<Dashboard>>(
    await dashboardRoute(
      apiRequest("/api/dashboard", { user }),
      routeContext({}),
    ),
  );
}

let createdCounter = 0;

/** 기록 하나. createdAt은 호출 순서대로 1분씩 늘어난다(최근 기록 순서 확인용). */
async function addJournal(
  user: TestUser,
  {
    title = "기록",
    studyDate = TODAY,
    durationMinutes = 30,
    nextReviewDate = null,
  }: {
    title?: string;
    studyDate?: ISODate;
    durationMinutes?: number | null;
    nextReviewDate?: ISODate | null;
  } = {},
) {
  createdCounter += 1;
  return db.journal.create({
    data: {
      userId: user.id,
      title,
      studyDate: isoDateToDbDate(studyDate),
      durationMinutes,
      content: { type: "doc", version: 1, blocks: [] },
      createdAt: new Date(NOW.getTime() - 86_400_000 + createdCounter * 60_000),
      reviewSchedule: nextReviewDate
        ? {
            create: {
              userId: user.id,
              nextReviewDate: isoDateToDbDate(nextReviewDate),
            },
          }
        : undefined,
    },
  });
}

describe("GET /api/dashboard", () => {
  it("세션이 없으면 401", async () => {
    const res = await getDashboard(undefined);
    expect(res.status).toBe(401);
  });

  it("신규 사용자: isNewUser true, 모든 값 0, 이번 주 월~일 7칸", async () => {
    const user = await createTestUser();

    const res = await getDashboard(user);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      isNewUser: true,
      today: { minutes: 0, count: 0 },
      week: {
        minutes: 0,
        daily: WEEK.map((date) => ({ date, minutes: 0, count: 0 })),
      },
      review: { todayCount: 0, overdueCount: 0, top: [] },
      recent: [],
    });
  });

  it("오늘·이번 주: 학습일(KST) 기준, 시간 미입력은 분에서만 빠진다", async () => {
    const user = await createTestUser();
    await addJournal(user, { studyDate: TODAY, durationMinutes: 60 });
    await addJournal(user, { studyDate: TODAY, durationMinutes: null });
    await addJournal(user, { studyDate: "2026-12-07", durationMinutes: 30 });
    await addJournal(user, { studyDate: "2026-12-13", durationMinutes: 15 });
    // 이번 주 밖: 지난주 일요일, 다음 주 월요일
    await addJournal(user, { studyDate: "2026-12-06", durationMinutes: 100 });
    await addJournal(user, { studyDate: "2026-12-14", durationMinutes: 100 });

    const res = await getDashboard(user);
    expect(res.status).toBe(200);
    expect(res.body.isNewUser).toBe(false);
    expect(res.body.today).toEqual({ minutes: 60, count: 2 });
    expect(res.body.week.minutes).toBe(105);
    expect(res.body.week.daily).toEqual([
      { date: "2026-12-07", minutes: 30, count: 1 },
      { date: "2026-12-08", minutes: 0, count: 0 },
      { date: "2026-12-09", minutes: 60, count: 2 },
      { date: "2026-12-10", minutes: 0, count: 0 },
      { date: "2026-12-11", minutes: 0, count: 0 },
      { date: "2026-12-12", minutes: 0, count: 0 },
      { date: "2026-12-13", minutes: 15, count: 1 },
    ]);
  });

  it("복습: 오늘 예정·지연 개수, 상위 3개는 지연 먼저 예정일 오름차순", async () => {
    const user = await createTestUser();
    const today1 = await addJournal(user, {
      title: "오늘 1",
      nextReviewDate: TODAY,
    });
    await addJournal(user, { title: "오늘 2", nextReviewDate: TODAY });
    const late1 = await addJournal(user, {
      title: "1일 지연",
      nextReviewDate: "2026-12-08",
    });
    const late5 = await addJournal(user, {
      title: "5일 지연",
      nextReviewDate: "2026-12-04",
    });
    await addJournal(user, { title: "내일", nextReviewDate: "2026-12-10" });
    await addJournal(user, { title: "복습 안 함" });

    const res = await getDashboard(user);
    expect(res.status).toBe(200);
    expect(res.body.review.todayCount).toBe(2);
    expect(res.body.review.overdueCount).toBe(2);
    expect(res.body.review.top.map((item) => item.id)).toEqual([
      late5.id,
      late1.id,
      today1.id,
    ]);
    expect(res.body.review.top.map((item) => item.review)).toEqual([
      { nextReviewDate: "2026-12-04", overdueDays: 5 },
      { nextReviewDate: "2026-12-08", overdueDays: 1 },
      { nextReviewDate: TODAY, overdueDays: 0 },
    ]);
  });

  it("최근 기록: createdAt 내림차순 최대 5개", async () => {
    const user = await createTestUser();
    const journals = [];
    for (let i = 1; i <= 6; i += 1) {
      // 학습일은 거꾸로 둬서 학습일순이 아니라 생성순인지 확인한다.
      journals.push(
        await addJournal(user, {
          title: `기록 ${i}`,
          studyDate: `2026-12-0${7 - i}`,
        }),
      );
    }

    const res = await getDashboard(user);
    expect(res.status).toBe(200);
    expect(res.body.recent.map((item) => item.title)).toEqual([
      "기록 6",
      "기록 5",
      "기록 4",
      "기록 3",
      "기록 2",
    ]);
  });

  it("다른 사용자의 기록·복습 일정은 섞이지 않는다", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    await addJournal(other, {
      studyDate: TODAY,
      durationMinutes: 90,
      nextReviewDate: "2026-12-01",
    });

    const res = await getDashboard(user);
    expect(res.status).toBe(200);
    expect(res.body.isNewUser).toBe(true);
    expect(res.body.today).toEqual({ minutes: 0, count: 0 });
    expect(res.body.week.minutes).toBe(0);
    expect(res.body.review).toEqual({
      todayCount: 0,
      overdueCount: 0,
      top: [],
    });
    expect(res.body.recent).toEqual([]);
  });
});
