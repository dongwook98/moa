import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getJournalRoute } from "@/app/api/journals/[id]/route";
import {
  DELETE as deleteScheduleRoute,
  PUT as putScheduleRoute,
} from "@/app/api/journals/[id]/review-schedule/route";
import { POST as postSessionRoute } from "@/app/api/journals/[id]/review-sessions/route";
import { POST as createJournalRoute } from "@/app/api/journals/route";
import { GET as listReviewsRoute } from "@/app/api/reviews/route";
import { db } from "@/lib/db";
import type { Paginated } from "@/lib/pagination";
import type { JournalInput } from "@/lib/validations/journal";
import type {
  JournalDetail,
  JournalSummary,
  ReviewSession,
} from "@/server/services/journal-view";
import type {
  DoneReviewItem,
  TodayReviews,
} from "@/server/services/review-service";

import {
  apiRequest,
  createTestUser,
  readJson,
  routeContext,
  type TestUser,
} from "./helpers";

type ErrorBody = {
  error: { code: string; message: string; fields?: Record<string, string> };
};
type Res<T> = T & Partial<ErrorBody>;

const noParams = routeContext({});
const MISSING_ID = "00000000-0000-4000-8000-000000000000";

// 2026-12-12 00:30 KST. UTC로는 아직 12월 11일이다.
const NOW = new Date("2026-12-11T15:30:00.000Z");
const TODAY = "2026-12-12";

beforeEach(() => {
  // pg·타이머는 그대로 두고 Date만 고정한다.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function journalInput(overrides: Partial<JournalInput> = {}): JournalInput {
  return {
    title: "클로저 정리",
    studyDate: "2026-12-01",
    durationMinutes: 60,
    categoryId: null,
    tagNames: [],
    understandingLevel: 2,
    content: { type: "doc", version: 1, blocks: [] },
    review: null,
    ...overrides,
  };
}

/** 기록을 만들고 복습 일정을 nextReviewDate로 둔다. null이면 일정 없음. */
async function journalDue(
  user: TestUser,
  nextReviewDate: string | null,
  overrides: Partial<JournalInput> = {},
) {
  const res = await readJson<{ journal: JournalDetail }>(
    await createJournalRoute(
      apiRequest("/api/journals", {
        method: "POST",
        user,
        body: journalInput({
          review: nextReviewDate ? { nextReviewDate } : null,
          ...overrides,
        }),
      }),
      noParams,
    ),
  );
  expect(res.status).toBe(201);
  return res.body.journal;
}

async function listReviews<T>(user: TestUser | undefined, query = "") {
  return readJson<Res<T>>(
    await listReviewsRoute(
      apiRequest(`/api/reviews${query}`, { user }),
      noParams,
    ),
  );
}

async function putSchedule(user: TestUser, id: string, body: unknown) {
  return readJson<Res<{ nextReviewDate: string }>>(
    await putScheduleRoute(
      apiRequest(`/api/journals/${id}/review-schedule`, {
        method: "PUT",
        user,
        body,
      }),
      routeContext({ id }),
    ),
  );
}

async function deleteSchedule(user: TestUser, id: string) {
  return readJson<ErrorBody | null>(
    await deleteScheduleRoute(
      apiRequest(`/api/journals/${id}/review-schedule`, {
        method: "DELETE",
        user,
      }),
      routeContext({ id }),
    ),
  );
}

async function completeReview(user: TestUser, id: string, body: unknown) {
  return readJson<Res<{ session: ReviewSession; isFirstReview: boolean }>>(
    await postSessionRoute(
      apiRequest(`/api/journals/${id}/review-sessions`, {
        method: "POST",
        user,
        body,
      }),
      routeContext({ id }),
    ),
  );
}

async function getJournal(user: TestUser, id: string) {
  const res = await readJson<JournalDetail>(
    await getJournalRoute(
      apiRequest(`/api/journals/${id}`, { user }),
      routeContext({ id }),
    ),
  );
  expect(res.status).toBe(200);
  return res.body;
}

function scheduleOf(journalId: string) {
  return db.reviewSchedule.findUnique({ where: { journalId } });
}

describe("GET /api/reviews", () => {
  it("세션이 없으면 401", async () => {
    const res = await listReviews(undefined);
    expect(res.status).toBe(401);
  });

  it("today: 지연 먼저, 각 그룹은 예정일 오름차순. 오늘은 KST 기준", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    const today = await journalDue(user, TODAY, { title: "오늘" });
    const late3 = await journalDue(user, "2026-12-09", { title: "3일 지연" });
    const late1 = await journalDue(user, "2026-12-11", { title: "1일 지연" });
    await journalDue(user, "2026-12-13", { title: "내일" });
    await journalDue(user, "2026-12-20", { title: "다음 주" });
    await journalDue(user, null, { title: "복습 안 함" });
    await journalDue(other, "2026-12-01", { title: "남의 기록" });

    const res = await listReviews<TodayReviews>(user);
    expect(res.status).toBe(200);
    expect(res.body.items.map((item) => item.id)).toEqual([
      late3.id,
      late1.id,
      today.id,
    ]);
    expect(res.body.items.map((item) => item.review)).toEqual([
      { nextReviewDate: "2026-12-09", overdueDays: 3 },
      { nextReviewDate: "2026-12-11", overdueDays: 1 },
      { nextReviewDate: TODAY, overdueDays: 0 },
    ]);
    expect(res.body.overdueCount).toBe(2);
    expect(res.body.todayCount).toBe(1);
    expect(res.body.nextUpcomingDate).toBe("2026-12-13");

    const explicit = await listReviews<TodayReviews>(user, "?tab=today");
    expect(explicit.body).toEqual(res.body);
  });

  it("today: 복습할 기록이 없으면 빈 목록, 다음 예정일이 없으면 null", async () => {
    const user = await createTestUser();
    const empty = await listReviews<TodayReviews>(user);
    expect(empty.body).toEqual({
      items: [],
      overdueCount: 0,
      todayCount: 0,
      nextUpcomingDate: null,
    });
  });

  it("upcoming: 내일 이후만 예정일 오름차순, 20개씩", async () => {
    const user = await createTestUser();
    await journalDue(user, TODAY);
    const later = await journalDue(user, "2026-12-30");
    const tomorrow = await journalDue(user, "2026-12-13");

    const res = await listReviews<Paginated<JournalSummary>>(
      user,
      "?tab=upcoming",
    );
    expect(res.status).toBe(200);
    expect(res.body.items.map((item) => item.id)).toEqual([
      tomorrow.id,
      later.id,
    ]);
    expect(res.body).toMatchObject({
      page: 1,
      pageSize: 20,
      total: 2,
      totalPages: 1,
    });

    const page2 = await listReviews<Paginated<JournalSummary>>(
      user,
      "?tab=upcoming&page=2",
    );
    expect(page2.body.items).toEqual([]);
    expect(page2.body.total).toBe(2);
  });

  it("done: 내 복습 이력을 복습 시각 내림차순으로, 기록 제목·분야와 함께", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    const category = await db.category.create({
      data: { userId: user.id, name: "JavaScript", color: "sky" },
    });
    const journal = await journalDue(user, TODAY, {
      title: "클로저",
      categoryId: category.id,
    });
    const otherJournal = await journalDue(other, TODAY);

    await completeReview(user, journal.id, {
      understandingLevel: 3,
      memo: null,
      nextReviewDate: "2026-12-15",
    });
    vi.setSystemTime(new Date(NOW.getTime() + 60_000));
    await completeReview(user, journal.id, {
      understandingLevel: 4,
      memo: "스코프 체인 다시 봄",
      nextReviewDate: null,
    });
    await completeReview(other, otherJournal.id, {
      understandingLevel: 5,
      memo: null,
      nextReviewDate: null,
    });

    const res = await listReviews<Paginated<DoneReviewItem>>(user, "?tab=done");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(
      res.body.items.map((item) => item.session.understandingLevel),
    ).toEqual([4, 3]);
    expect(res.body.items[0]).toEqual({
      session: {
        id: expect.any(String),
        reviewedAt: new Date(NOW.getTime() + 60_000).toISOString(),
        understandingLevel: 4,
        memo: "스코프 체인 다시 봄",
        nextReviewDate: null,
      },
      journal: {
        id: journal.id,
        title: "클로저",
        category: { id: category.id, name: "JavaScript", color: "sky" },
      },
    });
  });

  it("알 수 없는 tab이나 잘못된 page는 400", async () => {
    const user = await createTestUser();
    expect((await listReviews(user, "?tab=later")).status).toBe(400);
    expect((await listReviews(user, "?tab=upcoming&page=0")).status).toBe(400);
  });
});

describe("PUT /api/journals/:id/review-schedule", () => {
  it("일정이 없으면 만들고, 있으면 바꾼다", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, null);

    const created = await putSchedule(user, journal.id, {
      nextReviewDate: "2026-12-20",
    });
    expect(created.status).toBe(200);
    expect(created.body).toEqual({ nextReviewDate: "2026-12-20" });

    const updated = await putSchedule(user, journal.id, {
      nextReviewDate: TODAY,
    });
    expect(updated.status).toBe(200);
    expect((await getJournal(user, journal.id)).review).toEqual({
      nextReviewDate: TODAY,
      overdueDays: 0,
    });
    expect(await db.reviewSchedule.count()).toBe(1);
  });

  it("오늘(KST)보다 이전 날짜는 422", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, "2026-12-20");

    // UTC로는 오늘이지만 KST로는 어제
    const res = await putSchedule(user, journal.id, {
      nextReviewDate: "2026-12-11",
    });
    expect(res.status).toBe(422);
    expect(res.body.error?.fields).toHaveProperty("nextReviewDate");
    expect((await scheduleOf(journal.id))?.nextReviewDate).toEqual(
      new Date("2026-12-20T00:00:00.000Z"),
    );
  });

  it("날짜 형식이 틀리면 422", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, null);
    const res = await putSchedule(user, journal.id, {
      nextReviewDate: "2026-02-30",
    });
    expect(res.status).toBe(422);
    expect(res.body.error?.fields).toHaveProperty("nextReviewDate");
  });

  it("다른 사용자의 기록, 없는 기록, UUID가 아닌 id는 404. 날짜가 틀려도 404가 먼저", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const journal = await journalDue(owner, null);

    for (const id of [journal.id, MISSING_ID, "not-a-uuid"]) {
      const res = await putSchedule(intruder, id, {
        nextReviewDate: "2026-12-20",
      });
      expect(res.status).toBe(404);
    }
    const pastDate = await putSchedule(intruder, journal.id, {
      nextReviewDate: "2026-01-01",
    });
    expect(pastDate.status).toBe(404);
    expect(await scheduleOf(journal.id)).toBeNull();
  });
});

describe("DELETE /api/journals/:id/review-schedule", () => {
  it("일정을 지운다. 일정이 없어도 204", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, "2026-12-20");

    expect((await deleteSchedule(user, journal.id)).status).toBe(204);
    expect(await scheduleOf(journal.id)).toBeNull();
    expect((await getJournal(user, journal.id)).review).toBeNull();

    expect((await deleteSchedule(user, journal.id)).status).toBe(204);
  });

  it("다른 사용자의 기록은 404이고 일정은 남는다", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const journal = await journalDue(owner, "2026-12-20");

    expect((await deleteSchedule(intruder, journal.id)).status).toBe(404);
    expect((await deleteSchedule(intruder, MISSING_ID)).status).toBe(404);
    expect(await scheduleOf(journal.id)).not.toBeNull();
  });
});

describe("POST /api/journals/:id/review-sessions", () => {
  it("이력을 쌓고 다음 일정을 바꾼다. 첫 복습일 때만 isFirstReview", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, "2026-12-10");

    const first = await completeReview(user, journal.id, {
      understandingLevel: 3,
      memo: "  클로저가 변수를 기억하는 이유  ",
      nextReviewDate: "2026-12-15",
    });
    expect(first.status).toBe(201);
    expect(first.body).toEqual({
      session: {
        id: expect.any(String),
        reviewedAt: NOW.toISOString(),
        understandingLevel: 3,
        memo: "클로저가 변수를 기억하는 이유",
        nextReviewDate: "2026-12-15",
      },
      isFirstReview: true,
    });
    expect((await scheduleOf(journal.id))?.nextReviewDate).toEqual(
      new Date("2026-12-15T00:00:00.000Z"),
    );

    vi.setSystemTime(new Date(NOW.getTime() + 60_000));
    const second = await completeReview(user, journal.id, {
      understandingLevel: 4,
      memo: null,
      nextReviewDate: "2026-12-26",
    });
    expect(second.status).toBe(201);
    expect(second.body.isFirstReview).toBe(false);

    const detail = await getJournal(user, journal.id);
    expect(detail.reviewSessions.map((s) => s.nextReviewDate)).toEqual([
      "2026-12-26",
      "2026-12-15",
    ]);
    expect(detail.review).toEqual({
      nextReviewDate: "2026-12-26",
      overdueDays: 0,
    });
    expect(detail.understanding).toEqual({ initial: 2, current: 4 });
  });

  it("nextReviewDate가 null이면 복습을 끝낸다(일정 삭제)", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, TODAY);

    const res = await completeReview(user, journal.id, {
      understandingLevel: 5,
      memo: null,
      nextReviewDate: null,
    });
    expect(res.status).toBe(201);
    expect(res.body.session?.nextReviewDate).toBeNull();
    expect(await scheduleOf(journal.id)).toBeNull();
    expect(await db.reviewSession.count()).toBe(1);
  });

  it("일정 없는 기록도 복습할 수 있고, 날짜를 주면 일정을 만든다", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, null);

    const res = await completeReview(user, journal.id, {
      understandingLevel: null,
      memo: null,
      nextReviewDate: "2026-12-19",
    });
    expect(res.status).toBe(201);
    expect((await scheduleOf(journal.id))?.nextReviewDate).toEqual(
      new Date("2026-12-19T00:00:00.000Z"),
    );
  });

  it("이해도 없이 복습해도 현재 이해도는 그 전 값을 유지한다(D46)", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, TODAY);

    await completeReview(user, journal.id, {
      understandingLevel: 4,
      memo: null,
      nextReviewDate: "2026-12-15",
    });
    vi.setSystemTime(new Date(NOW.getTime() + 60_000));
    await completeReview(user, journal.id, {
      understandingLevel: null,
      memo: "",
      nextReviewDate: "2026-12-20",
    });

    const detail = await getJournal(user, journal.id);
    expect(detail.understanding).toEqual({ initial: 2, current: 4 });
    expect(detail.reviewSessions[0]).toMatchObject({
      understandingLevel: null,
      memo: null,
    });
  });

  it("첫 복습 여부는 사용자마다 따로 센다", async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const journalA = await journalDue(a, TODAY);
    const journalB = await journalDue(b, TODAY);
    const body = { understandingLevel: 3, memo: null, nextReviewDate: null };

    expect(
      (await completeReview(a, journalA.id, body)).body.isFirstReview,
    ).toBe(true);
    expect(
      (await completeReview(b, journalB.id, body)).body.isFirstReview,
    ).toBe(true);
  });

  it("잘못된 입력은 필드별 메시지와 함께 422이고 아무것도 바꾸지 않는다", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, TODAY);

    const res = await completeReview(user, journal.id, {
      understandingLevel: 6,
      memo: "가".repeat(1001),
      nextReviewDate: "2026/12/20",
    });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error?.fields ?? {}).sort()).toEqual([
      "memo",
      "nextReviewDate",
      "understandingLevel",
    ]);

    const past = await completeReview(user, journal.id, {
      understandingLevel: 3,
      memo: null,
      nextReviewDate: "2026-12-11",
    });
    expect(past.status).toBe(422);
    expect(past.body.error?.fields).toHaveProperty("nextReviewDate");

    expect(await db.reviewSession.count()).toBe(0);
    expect((await scheduleOf(journal.id))?.nextReviewDate).toEqual(
      new Date(`${TODAY}T00:00:00.000Z`),
    );
  });

  it("다른 사용자의 기록은 404이고 이력이 쌓이지 않는다", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const journal = await journalDue(owner, TODAY);
    const body = { understandingLevel: 3, memo: null, nextReviewDate: null };

    expect((await completeReview(intruder, journal.id, body)).status).toBe(404);
    expect((await completeReview(intruder, MISSING_ID, body)).status).toBe(404);
    expect(await db.reviewSession.count()).toBe(0);
    expect(await scheduleOf(journal.id)).not.toBeNull();
  });

  it("일정 갱신이 실패하면 이력도 남지 않는다(한 트랜잭션)", async () => {
    const user = await createTestUser();
    const journal = await journalDue(user, TODAY);

    // 일정 변경을 DB에서 실패시킨다. Prisma를 mock하지 않고 실제 트랜잭션 롤백을 확인한다.
    await db.$executeRawUnsafe(`
      CREATE FUNCTION test_reject_schedule() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'rejected by test'; END;
      $$ LANGUAGE plpgsql`);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER test_reject_schedule BEFORE UPDATE OR DELETE ON review_schedules
      FOR EACH ROW EXECUTE FUNCTION test_reject_schedule()`);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await completeReview(user, journal.id, {
        understandingLevel: 4,
        memo: null,
        nextReviewDate: "2026-12-20",
      });
      expect(res.status).toBe(500);
      const ended = await completeReview(user, journal.id, {
        understandingLevel: 4,
        memo: null,
        nextReviewDate: null,
      });
      expect(ended.status).toBe(500);
    } finally {
      error.mockRestore();
      await db.$executeRawUnsafe(
        "DROP TRIGGER test_reject_schedule ON review_schedules",
      );
      await db.$executeRawUnsafe("DROP FUNCTION test_reject_schedule()");
    }

    expect(await db.reviewSession.count()).toBe(0);
    expect((await scheduleOf(journal.id))?.nextReviewDate).toEqual(
      new Date(`${TODAY}T00:00:00.000Z`),
    );
  });
});
