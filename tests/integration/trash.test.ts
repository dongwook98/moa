import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as analyticsRoute } from "@/app/api/analytics/route";
import { GET as calendarRoute } from "@/app/api/calendar/route";
import { GET as cronRoute } from "@/app/api/cron/trash-purge/route";
import { GET as dashboardRoute } from "@/app/api/dashboard/route";
import { POST as postSessionRoute } from "@/app/api/journals/[id]/review-sessions/route";
import {
  DELETE as deleteScheduleRoute,
  PUT as putScheduleRoute,
} from "@/app/api/journals/[id]/review-schedule/route";
import {
  DELETE as deleteJournalRoute,
  GET as getJournalRoute,
  PATCH as patchJournalRoute,
} from "@/app/api/journals/[id]/route";
import {
  GET as listJournalsRoute,
  POST as createJournalRoute,
} from "@/app/api/journals/route";
import { POST as demoSessionRoute } from "@/app/api/demo/session/route";
import { DELETE as deleteMeRoute, GET as meRoute } from "@/app/api/me/route";
import { GET as listReviewsRoute } from "@/app/api/reviews/route";
import { POST as restoreRoute } from "@/app/api/trash/[id]/restore/route";
import { DELETE as purgeRoute } from "@/app/api/trash/[id]/route";
import {
  DELETE as emptyRoute,
  GET as listTrashRoute,
} from "@/app/api/trash/route";
import { db } from "@/lib/db";
import type { Paginated } from "@/lib/pagination";
import type { JournalInput } from "@/lib/validations/journal";
import type { Analytics } from "@/server/services/analytics-aggregate";
import type { CalendarMonth } from "@/server/services/calendar-view";
import type { Dashboard } from "@/server/services/dashboard-service";
import type {
  JournalDetail,
  JournalSummary,
} from "@/server/services/journal-view";
import { resetDemoAccount } from "@/server/services/demo-service";
import type {
  DoneReviewItem,
  TodayReviews,
} from "@/server/services/review-service";
import type { TrashItem } from "@/server/services/trash-service";

import {
  apiRequest,
  createTestUser,
  nextIp,
  readJson,
  routeContext,
  type TestUser,
} from "./helpers";

type ErrorBody = { error?: { code: string; message: string } };
type Res<T> = T & ErrorBody;

const noParams = routeContext({});
const MISSING_ID = "00000000-0000-4000-8000-000000000000";
const CRON_SECRET = "test-cron-secret";

// 2026-12-12 13:00 KST
const NOW = new Date("2026-12-12T04:00:00.000Z");
const TODAY = "2026-12-12";
const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function journalInput(overrides: Partial<JournalInput> = {}): JournalInput {
  return {
    title: "클로저 정리",
    studyDate: TODAY,
    durationMinutes: 60,
    categoryId: null,
    tagNames: [],
    understandingLevel: 3,
    content: { type: "doc", version: 1, blocks: [] },
    review: null,
    ...overrides,
  };
}

async function createDirect(user: TestUser, overrides: Partial<JournalInput>) {
  return readJson<{ journal: JournalDetail; isFirstJournal: boolean }>(
    await createJournalRoute(
      apiRequest("/api/journals", {
        method: "POST",
        user,
        body: journalInput(overrides),
      }),
      noParams,
    ),
  );
}

async function create(user: TestUser, overrides: Partial<JournalInput> = {}) {
  const res = await createDirect(user, overrides);
  expect(res.status).toBe(201);
  return res.body.journal;
}

const idCtx = (id: string) => routeContext({ id });

async function trash(user: TestUser, id: string) {
  return readJson<Res<null>>(
    await deleteJournalRoute(
      apiRequest(`/api/journals/${id}`, { method: "DELETE", user }),
      idCtx(id),
    ),
  );
}

async function restore(user: TestUser | undefined, id: string) {
  return readJson<Res<null>>(
    await restoreRoute(
      apiRequest(`/api/trash/${id}/restore`, { method: "POST", user }),
      idCtx(id),
    ),
  );
}

async function purge(user: TestUser | undefined, id: string) {
  return readJson<Res<null>>(
    await purgeRoute(
      apiRequest(`/api/trash/${id}`, { method: "DELETE", user }),
      idCtx(id),
    ),
  );
}

async function empty(user: TestUser | undefined) {
  return readJson<Res<null>>(
    await emptyRoute(
      apiRequest("/api/trash", { method: "DELETE", user }),
      noParams,
    ),
  );
}

async function listTrash(user: TestUser | undefined, query = "") {
  return readJson<Res<Paginated<TrashItem>>>(
    await listTrashRoute(apiRequest(`/api/trash${query}`, { user }), noParams),
  );
}

async function getJournal(user: TestUser, id: string) {
  return readJson<Res<JournalDetail>>(
    await getJournalRoute(
      apiRequest(`/api/journals/${id}`, { user }),
      idCtx(id),
    ),
  );
}

async function listJournals(user: TestUser) {
  return readJson<Paginated<JournalSummary>>(
    await listJournalsRoute(apiRequest("/api/journals", { user }), noParams),
  );
}

async function listReviews<T>(user: TestUser, query: string) {
  return readJson<T>(
    await listReviewsRoute(
      apiRequest(`/api/reviews${query}`, { user }),
      noParams,
    ),
  );
}

function cron(authorization?: string) {
  return cronRoute(
    new Request("http://localhost:3000/api/cron/trash-purge", {
      headers: authorization ? { authorization } : {},
    }),
  );
}

/** deletedAt을 KST 기준 며칠 전 같은 시각으로 되돌린다. */
async function backdate(id: string, daysAgo: number) {
  await db.journal.update({
    where: { id },
    data: { deletedAt: new Date(NOW.getTime() - daysAgo * DAY_MS) },
  });
}

describe("휴지통으로 옮긴 기록은 모든 화면에서 빠진다", () => {
  it("목록·상세·캘린더·대시보드·분석", async () => {
    const user = await createTestUser();
    const journal = await create(user, { durationMinutes: 45 });
    const other = await create(user, {
      title: "남는 기록",
      durationMinutes: 15,
    });
    expect((await trash(user, journal.id)).status).toBe(204);

    const list = await listJournals(user);
    expect(list.body.items.map((item) => item.id)).toEqual([other.id]);
    expect(list.body.total).toBe(1);
    expect((await getJournal(user, journal.id)).status).toBe(404);

    const calendar = await readJson<CalendarMonth>(
      await calendarRoute(
        apiRequest("/api/calendar?month=2026-12", { user }),
        noParams,
      ),
    );
    expect(calendar.body.days).toEqual([
      expect.objectContaining({ date: TODAY, count: 1, totalMinutes: 15 }),
    ]);

    const dashboard = await readJson<Dashboard>(
      await dashboardRoute(apiRequest("/api/dashboard", { user }), noParams),
    );
    expect(dashboard.body.today).toEqual({ minutes: 15, count: 1 });
    expect(dashboard.body.recent.map((item) => item.id)).toEqual([other.id]);

    const analytics = await readJson<Analytics>(
      await analyticsRoute(
        apiRequest("/api/analytics?preset=week", { user }),
        noParams,
      ),
    );
    expect(analytics.body.totals).toMatchObject({ minutes: 15, count: 1 });
  });

  it("기록이 휴지통뿐이면 대시보드는 새 사용자 상태", async () => {
    const user = await createTestUser();
    const journal = await create(user);
    await trash(user, journal.id);
    const dashboard = await readJson<Dashboard>(
      await dashboardRoute(apiRequest("/api/dashboard", { user }), noParams),
    );
    expect(dashboard.body.isNewUser).toBe(true);
  });

  it("복습 오늘·예정·완료·다음 예정일", async () => {
    const user = await createTestUser();
    const due = await create(user, { review: { nextReviewDate: TODAY } });
    const upcoming = await create(user, {
      review: { nextReviewDate: "2026-12-20" },
    });
    const done = await create(user, { review: { nextReviewDate: TODAY } });
    await db.reviewSession.create({
      data: {
        journalId: done.id,
        userId: user.id,
        reviewedAt: NOW,
        understandingLevel: 4,
      },
    });
    // 살아 있는 상태에서의 기준선
    expect(
      (await listReviews<TodayReviews>(user, "?tab=today")).body.items,
    ).toHaveLength(2);

    for (const journal of [due, upcoming, done]) {
      await trash(user, journal.id);
    }

    const today = await listReviews<TodayReviews>(user, "?tab=today");
    expect(today.body).toMatchObject({
      items: [],
      todayCount: 0,
      nextUpcomingDate: null,
    });
    const up = await listReviews<Paginated<JournalSummary>>(
      user,
      "?tab=upcoming",
    );
    expect(up.body.total).toBe(0);
    const doneList = await listReviews<Paginated<DoneReviewItem>>(
      user,
      "?tab=done",
    );
    expect(doneList.body.total).toBe(0);
  });

  it("복습 일정·세션 변경은 404", async () => {
    const user = await createTestUser();
    const journal = await create(user, { review: { nextReviewDate: TODAY } });
    await trash(user, journal.id);

    const put = await putScheduleRoute(
      apiRequest(`/api/journals/${journal.id}/review-schedule`, {
        method: "PUT",
        user,
        body: { nextReviewDate: "2026-12-20" },
      }),
      idCtx(journal.id),
    );
    expect(put.status).toBe(404);
    const del = await deleteScheduleRoute(
      apiRequest(`/api/journals/${journal.id}/review-schedule`, {
        method: "DELETE",
        user,
      }),
      idCtx(journal.id),
    );
    expect(del.status).toBe(404);
    const session = await postSessionRoute(
      apiRequest(`/api/journals/${journal.id}/review-sessions`, {
        method: "POST",
        user,
        body: { understandingLevel: 3, memo: null, nextReviewDate: null },
      }),
      idCtx(journal.id),
    );
    expect(session.status).toBe(404);
    // 일정은 그대로
    expect(await db.reviewSchedule.count({ where: { userId: user.id } })).toBe(
      1,
    );
    expect(await db.reviewSession.count({ where: { userId: user.id } })).toBe(
      0,
    );
  });

  it("PATCH는 404", async () => {
    const user = await createTestUser();
    const journal = await create(user);
    await trash(user, journal.id);
    const res = await patchJournalRoute(
      apiRequest(`/api/journals/${journal.id}`, {
        method: "PATCH",
        user,
        body: { title: "x", expectedUpdatedAt: journal.updatedAt },
      }),
      idCtx(journal.id),
    );
    expect(res.status).toBe(404);
  });

  it("첫 기록·첫 복습 판정에서 휴지통 기록은 제외", async () => {
    const user = await createTestUser();
    const first = await create(user);
    await trash(user, first.id);
    const second = await createDirect(user, { title: "새 기록" });
    expect(second.body.isFirstJournal).toBe(true);

    // 휴지통 기록의 복습 이력이 있어도 첫 복습으로 센다.
    await db.reviewSession.create({
      data: {
        journalId: first.id,
        userId: user.id,
        reviewedAt: NOW,
        understandingLevel: 3,
      },
    });
    const live = await create(user, { review: { nextReviewDate: TODAY } });
    const res = await readJson<{ isFirstReview: boolean }>(
      await postSessionRoute(
        apiRequest(`/api/journals/${live.id}/review-sessions`, {
          method: "POST",
          user,
          body: { understandingLevel: 3, memo: null, nextReviewDate: null },
        }),
        idCtx(live.id),
      ),
    );
    expect(res.body.isFirstReview).toBe(true);
  });
});

describe("GET /api/trash", () => {
  it("세션이 없으면 401, page가 잘못되면 400", async () => {
    expect((await listTrash(undefined)).status).toBe(401);
    const user = await createTestUser();
    expect((await listTrash(user, "?page=0")).status).toBe(400);
  });

  it("내 휴지통만 삭제 시각 내림차순으로, 남은 일수와 함께 돌려준다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const older = await create(alice, { title: "오래된" });
    const newer = await create(alice, { title: "" });
    const live = await create(alice, { title: "살아있음" });
    const bobs = await create(bob);
    await trash(alice, older.id);
    await trash(alice, newer.id);
    await trash(bob, bobs.id);
    await backdate(older.id, 10);

    const res = await listTrash(alice);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((item) => item.id)).toEqual([newer.id, older.id]);
    expect(res.body.items[0]).toEqual({
      id: newer.id,
      title: "",
      studyDate: TODAY,
      deletedAt: NOW.toISOString(),
      daysLeft: 30,
    });
    expect(res.body.items[1].daysLeft).toBe(20);
    expect(res.body.items.map((item) => item.id)).not.toContain(live.id);
  });

  it("20개씩 나눈다", async () => {
    const user = await createTestUser();
    const ids = [];
    for (let i = 0; i < 21; i += 1) ids.push((await create(user)).id);
    await db.journal.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: NOW },
    });
    const first = await listTrash(user);
    expect(first.body).toMatchObject({ page: 1, totalPages: 2, total: 21 });
    expect(first.body.items).toHaveLength(20);
    expect((await listTrash(user, "?page=2")).body.items).toHaveLength(1);
  });

  it("KST 날짜 기준으로 센다: 오늘 00:30 KST에 지우면 오늘도 30일 남음", async () => {
    // 시계를 옮기면 세션이 만료되므로 시계는 NOW에 두고 삭제 시각을 바꾼다.
    const user = await createTestUser();
    const journal = await create(user);
    await trash(user, journal.id);
    const setDeletedAt = (iso: string) =>
      db.journal.update({
        where: { id: journal.id },
        data: { deletedAt: new Date(iso) },
      });
    await setDeletedAt("2026-12-11T15:30:00.000Z"); // 2026-12-12 00:30 KST(오늘)
    expect((await listTrash(user)).body.items[0].daysLeft).toBe(30);
    await setDeletedAt("2026-12-11T14:59:59.000Z"); // 2026-12-11 23:59:59 KST(어제)
    expect((await listTrash(user)).body.items[0].daysLeft).toBe(29);
  });
});

describe("POST /api/trash/:id/restore", () => {
  it("세션이 없으면 401", async () => {
    expect((await restore(undefined, MISSING_ID)).status).toBe(401);
  });

  it("복원하면 태그·분야·복습 일정·이력이 그대로 돌아온다", async () => {
    const user = await createTestUser();
    const category = await db.category.create({
      data: { userId: user.id, name: "JS", color: "sage" },
    });
    const journal = await create(user, {
      categoryId: category.id,
      tagNames: ["클로저", "함수"],
      review: { nextReviewDate: "2026-12-20" },
    });
    await db.reviewSession.create({
      data: {
        journalId: journal.id,
        userId: user.id,
        reviewedAt: NOW,
        understandingLevel: 4,
        memo: "복습함",
      },
    });
    const before = await getJournal(user, journal.id);

    await trash(user, journal.id);
    const res = await restore(user, journal.id);
    expect(res).toEqual({ status: 204, body: null });

    const after = await getJournal(user, journal.id);
    expect(after.status).toBe(200);
    expect(after.body).toEqual(before.body);
    expect(after.body.category?.id).toBe(category.id);
    expect(after.body.tags.map((tag) => tag.name)).toEqual(["클로저", "함수"]);
    expect(after.body.review?.nextReviewDate).toBe("2026-12-20");
    expect(after.body.reviewSessions).toHaveLength(1);
    expect((await listTrash(user)).body.total).toBe(0);
    expect((await listJournals(user)).body.total).toBe(1);
  });

  it("휴지통에 없는 기록(살아 있는 기록)·없는 기록·UUID가 아닌 id는 404", async () => {
    const user = await createTestUser();
    const live = await create(user);
    expect((await restore(user, live.id)).status).toBe(404);
    expect((await restore(user, MISSING_ID)).status).toBe(404);
    expect((await restore(user, "abc")).status).toBe(404);
  });

  it("다른 사용자의 휴지통 기록은 404이고 그대로 남는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobs = await create(bob);
    await trash(bob, bobs.id);
    expect((await restore(alice, bobs.id)).status).toBe(404);
    expect((await listTrash(bob)).body.total).toBe(1);
  });
});

describe("DELETE /api/trash/:id (영구 삭제)", () => {
  it("세션이 없으면 401", async () => {
    expect((await purge(undefined, MISSING_ID)).status).toBe(401);
  });

  it("기록과 태그 연결·복습 일정·복습 이력을 함께 지운다. 태그는 남는다", async () => {
    const user = await createTestUser();
    const journal = await create(user, {
      tagNames: ["JS"],
      review: { nextReviewDate: "2026-12-20" },
    });
    await db.reviewSession.create({
      data: {
        journalId: journal.id,
        userId: user.id,
        reviewedAt: NOW,
        understandingLevel: 4,
      },
    });
    await trash(user, journal.id);

    expect(await purge(user, journal.id)).toEqual({ status: 204, body: null });
    expect(await db.journal.count()).toBe(0);
    expect(await db.journalTag.count()).toBe(0);
    expect(await db.reviewSchedule.count()).toBe(0);
    expect(await db.reviewSession.count()).toBe(0);
    expect(await db.tag.count()).toBe(1);
  });

  it("휴지통에 없는 기록(살아 있는 기록)·없는 기록은 404이고 살아 있는 기록은 남는다", async () => {
    const user = await createTestUser();
    const live = await create(user);
    expect((await purge(user, live.id)).status).toBe(404);
    expect((await purge(user, MISSING_ID)).status).toBe(404);
    expect((await purge(user, "abc")).status).toBe(404);
    expect((await getJournal(user, live.id)).status).toBe(200);
  });

  it("다른 사용자의 휴지통 기록은 404이고 지워지지 않는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobs = await create(bob);
    await trash(bob, bobs.id);
    expect((await purge(alice, bobs.id)).status).toBe(404);
    expect(await db.journal.count()).toBe(1);
  });
});

describe("DELETE /api/trash (비우기)", () => {
  it("세션이 없으면 401", async () => {
    expect((await empty(undefined)).status).toBe(401);
  });

  it("내 휴지통만 비우고 살아 있는 기록과 다른 사용자의 휴지통은 남긴다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const a1 = await create(alice);
    const a2 = await create(alice);
    const live = await create(alice);
    const bobs = await create(bob);
    await trash(alice, a1.id);
    await trash(alice, a2.id);
    await trash(bob, bobs.id);

    expect(await empty(alice)).toEqual({ status: 204, body: null });
    expect((await listTrash(alice)).body.total).toBe(0);
    expect((await getJournal(alice, live.id)).status).toBe(200);
    expect((await listTrash(bob)).body.total).toBe(1);
  });

  it("비어 있어도 204", async () => {
    const user = await createTestUser();
    expect((await empty(user)).status).toBe(204);
  });
});

describe("GET /api/cron/trash-purge", () => {
  it.each([
    ["Authorization 헤더 없음", undefined],
    ["틀린 시크릿", "Bearer wrong"],
    ["Bearer 뒤가 빔", "Bearer "],
  ])("%s이면 401", async (_name, authorization) => {
    const user = await createTestUser();
    const journal = await create(user);
    await trash(user, journal.id);
    await backdate(journal.id, 60);

    const res = await readJson<ErrorBody>(await cron(authorization));
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("UNAUTHENTICATED");
    expect(await db.journal.count()).toBe(1);
  });

  it("CRON_SECRET이 비어 있으면 항상 401", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await cron("Bearer ")).status).toBe(401);
    expect((await cron("")).status).toBe(401);
  });

  it("보관 30일이 지난 기록만 모든 사용자에 걸쳐 영구 삭제한다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const expiredA = await create(alice, { tagNames: ["JS"] });
    const expiredB = await create(bob);
    const lastDay = await create(alice); // 30일 전 삭제: 아직 오늘까지 보관
    const recent = await create(alice);
    const live = await create(bob);
    for (const journal of [expiredA, expiredB, lastDay, recent]) {
      await trash(journal === expiredB ? bob : alice, journal.id);
    }
    await backdate(expiredA.id, 31);
    await backdate(expiredB.id, 40);
    await backdate(lastDay.id, 30);
    await backdate(recent.id, 1);

    const res = await readJson<{ ok: boolean; purged: number }>(
      await cron(`Bearer ${CRON_SECRET}`),
    );

    expect(res).toEqual({ status: 200, body: { ok: true, purged: 2 } });
    const remaining = await db.journal.findMany({ select: { id: true } });
    expect(remaining.map((row) => row.id).sort()).toEqual(
      [lastDay.id, recent.id, live.id].sort(),
    );
    expect(await db.journalTag.count()).toBe(0);
  });

  it("삭제일(KST)+30일이 지난 다음 날 정리한다", async () => {
    const user = await createTestUser();
    const journal = await create(user);
    // 2026-12-12 23:59 KST 삭제
    await db.journal.update({
      where: { id: journal.id },
      data: { deletedAt: new Date("2026-12-12T14:59:00.000Z") },
    });
    // 2027-01-11 04:00 KST: 삭제일 + 30일 = 오늘 → 아직 보관
    vi.setSystemTime(new Date("2027-01-10T19:00:00.000Z"));
    expect((await cron(`Bearer ${CRON_SECRET}`)).status).toBe(200);
    expect(await db.journal.count()).toBe(1);
    // 2027-01-12 04:00 KST → 정리
    vi.setSystemTime(new Date("2027-01-11T19:00:00.000Z"));
    const res = await readJson<{ purged: number }>(
      await cron(`Bearer ${CRON_SECRET}`),
    );
    expect(res.body.purged).toBe(1);
    expect(await db.journal.count()).toBe(0);
  });

  it("살아 있는 기록은 오래돼도 지우지 않는다", async () => {
    const user = await createTestUser();
    const journal = await create(user);
    await db.journal.update({
      where: { id: journal.id },
      data: { createdAt: new Date(NOW.getTime() - 90 * DAY_MS) },
    });
    const res = await readJson<{ purged: number }>(
      await cron(`Bearer ${CRON_SECRET}`),
    );
    expect(res.body.purged).toBe(0);
    expect(await db.journal.count()).toBe(1);
  });
});

describe("계정 삭제·데모 초기화", () => {
  it("계정을 삭제하면 휴지통 기록도 함께 지워진다", async () => {
    const user = await createTestUser();
    const journal = await create(user, { tagNames: ["JS"] });
    await trash(user, journal.id);
    const email = (
      await db.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { email: true },
      })
    ).email;

    const res = await deleteMeRoute(
      apiRequest("/api/me", {
        method: "DELETE",
        user,
        body: { confirmEmail: email },
      }),
      noParams,
    );

    expect(res.status).toBe(204);
    expect(await db.journal.count({ where: { userId: user.id } })).toBe(0);
    expect(await db.journalTag.count()).toBe(0);
  });

  it("데모 초기화는 휴지통 기록도 지우고 시드로 되돌린다", async () => {
    await resetDemoAccount();
    const demo = await db.user.findFirstOrThrow({ where: { isDemo: true } });
    const seeded = await db.journal.count({ where: { userId: demo.id } });
    expect(seeded).toBeGreaterThan(0);
    await db.journal.updateMany({
      where: { userId: demo.id },
      data: { deletedAt: NOW },
    });

    await resetDemoAccount();

    expect(await db.journal.count({ where: { userId: demo.id } })).toBe(seeded);
    expect(
      await db.journal.count({
        where: { userId: demo.id, deletedAt: { not: null } },
      }),
    ).toBe(0);
  });
});

describe("테스트 계정", () => {
  it("휴지통을 쓸 수 있다(차단하지 않음)", async () => {
    const response = await demoSessionRoute(
      new Request("http://localhost:3000/api/demo/session", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "x-forwarded-for": nextIp(),
        },
      }),
    );
    expect(response.status).toBe(204);
    const cookie = response.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .filter((c) => !c.endsWith("="))
      .join("; ");
    const me = await readJson<{ id: string }>(
      await meRoute(
        apiRequest("/api/me", { user: { id: "", cookie } }),
        noParams,
      ),
    );
    const demo: TestUser = { id: me.body.id, cookie };
    const journal = await create(demo);

    expect((await trash(demo, journal.id)).status).toBe(204);
    expect((await listTrash(demo)).body.total).toBe(1);
    expect((await restore(demo, journal.id)).status).toBe(204);
    expect((await trash(demo, journal.id)).status).toBe(204);
    expect((await purge(demo, journal.id)).status).toBe(204);
    expect((await empty(demo)).status).toBe(204);
  });
});
