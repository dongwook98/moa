import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as analyticsRoute } from "@/app/api/analytics/route";
import { GET as calendarRoute } from "@/app/api/calendar/route";
import { GET as cronRoute } from "@/app/api/cron/demo-reset/route";
import { POST as demoSessionRoute } from "@/app/api/demo/session/route";
import { POST as createJournalRoute } from "@/app/api/journals/route";
import { GET as listJournalsRoute } from "@/app/api/journals/route";
import { GET as meRoute } from "@/app/api/me/route";
import { GET as listReviewsRoute } from "@/app/api/reviews/route";
import { toPlainText } from "@/features/journal/editor-document/plain-text";
import { editorDocumentSchema } from "@/features/journal/editor-document/schema";
import { db } from "@/lib/db";
import type { Paginated } from "@/lib/pagination";
import type { Analytics } from "@/server/services/analytics-aggregate";
import { buildDemoSeed } from "@/server/services/demo-seed";
import type { JournalSummary } from "@/server/services/journal-view";
import type { Me } from "@/server/services/me-service";
import type { TodayReviews } from "@/server/services/review-service";

import {
  apiRequest,
  authCall,
  createTestUser,
  nextIp,
  readJson,
  routeContext,
  type TestUser,
} from "./helpers";

const ORIGIN = "http://localhost:3000";
const noParams = routeContext({});

// 2026-12-15 13:00 KST
const NOW = new Date("2026-12-15T04:00:00.000Z");
const SEED = buildDemoSeed("2026-12-15");
const CRON_SECRET = "test-cron-secret";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

type ErrorBody = { error: { code: string; message: string } };

async function demoSignIn(ip = nextIp()) {
  const response = await demoSessionRoute(
    new Request(`${ORIGIN}/api/demo/session`, {
      method: "POST",
      headers: { origin: ORIGIN, "x-forwarded-for": ip },
    }),
  );
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");
  return { response, cookie };
}

async function demoUser(): Promise<TestUser> {
  const { response, cookie } = await demoSignIn();
  expect(response.status).toBe(204);
  const me = await readJson<Me>(
    await meRoute(
      apiRequest("/api/me", { user: { id: "", cookie } }),
      noParams,
    ),
  );
  return { id: me.body.id, cookie };
}

async function journalTotal(user: TestUser) {
  const res = await readJson<Paginated<JournalSummary>>(
    await listJournalsRoute(apiRequest("/api/journals", { user }), noParams),
  );
  return res.body.total;
}

function cron(authorization?: string) {
  return cronRoute(
    new Request(`${ORIGIN}/api/cron/demo-reset`, {
      headers: authorization ? { authorization } : {},
    }),
  );
}

describe("POST /api/demo/session", () => {
  it("버튼 한 번으로 데이터가 채워진 테스트 계정에 로그인한다", async () => {
    const { response, cookie } = await demoSignIn();

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(cookie).toContain("better-auth.session_token=");

    const user = { id: "", cookie };
    const me = await readJson<Me>(
      await meRoute(apiRequest("/api/me", { user }), noParams),
    );
    expect(me.body).toMatchObject({ isDemo: true, hasPassword: false });

    expect(await journalTotal(user)).toBe(SEED.journals.length);

    const reviews = await readJson<TodayReviews>(
      await listReviewsRoute(
        apiRequest("/api/reviews?tab=today", { user }),
        noParams,
      ),
    );
    expect(reviews.body.overdueCount).toBeGreaterThan(0);
    expect(reviews.body.todayCount).toBeGreaterThan(0);

    const analytics = await readJson<Analytics>(
      await analyticsRoute(
        apiRequest("/api/analytics?preset=30d", { user }),
        noParams,
      ),
    );
    expect(analytics.body.totals.minutes).toBeGreaterThan(0);
    expect(analytics.body.previous).not.toBeNull();
    expect(
      analytics.body.byCategory.filter((c) => c.category !== null).length,
    ).toBe(SEED.categories.length);

    const calendar = await readJson<{
      days: { date: string; count: number }[];
    }>(
      await calendarRoute(
        apiRequest("/api/calendar?month=2026-12", { user }),
        noParams,
      ),
    );
    const decemberDates = new Set(
      SEED.journals
        .map((j) => j.studyDate)
        .filter((d) => d.startsWith("2026-12")),
    );
    expect(calendar.body.days.map((d) => d.date).sort()).toEqual(
      [...decemberDates].sort(),
    );
  });

  it("시드 기록도 본문 검색용 content_text를 함께 저장한다", async () => {
    const user = await demoUser();
    const rows = await db.journal.findMany({
      where: { userId: user.id },
      select: { content: true, contentText: true },
    });
    expect(rows.length).toBe(SEED.journals.length);
    expect(rows.some((row) => row.contentText !== "")).toBe(true);
    for (const row of rows) {
      expect(row.contentText).toBe(
        toPlainText(editorDocumentSchema.parse(row.content)),
      );
    }
  });

  it("이미 있는 테스트 계정은 다시 시드하지 않고 같은 계정으로 로그인한다", async () => {
    const first = await demoUser();
    await createJournalRoute(
      apiRequest("/api/journals", {
        method: "POST",
        user: first,
        body: {
          title: "리뷰어가 남긴 기록",
          studyDate: "2026-12-15",
          durationMinutes: null,
          understandingLevel: null,
          categoryId: null,
          tagNames: [],
          content: { type: "doc", version: 1, blocks: [] },
          review: null,
        },
      }),
      noParams,
    );

    const second = await demoUser();

    expect(second.id).toBe(first.id);
    expect(await journalTotal(second)).toBe(SEED.journals.length + 1);
    expect(await db.user.count({ where: { isDemo: true } })).toBe(1);
  });

  it("같은 IP에서 너무 자주 요청하면 429", async () => {
    const ip = nextIp();
    let last: Response | undefined;
    for (let i = 0; i < 11; i += 1) {
      last = (await demoSignIn(ip)).response;
    }

    expect(last?.status).toBe(429);
    expect(last?.headers.get("Retry-After")).toBeTruthy();
    expect(((await last?.json()) as ErrorBody).error.code).toBe("RATE_LIMITED");
  });
});

describe("테스트 계정 제한", () => {
  it.each([
    ["/change-password", { currentPassword: "x", newPassword: "password123" }],
    ["/change-email", { newEmail: "taken@example.com" }],
    ["/delete-user", {}],
    ["/link-social", { provider: "github" }],
    ["/unlink-account", { providerId: "github" }],
    ["/revoke-sessions", {}],
    ["/revoke-other-sessions", {}],
    ["/revoke-session", { token: "x" }],
    ["/update-user", { image: "https://example.com/a.png" }],
  ])("%s → 403 DEMO_FORBIDDEN", async (path, body) => {
    const { cookie } = await demoUser();

    const res = await authCall("POST", path, body, { cookie, ip: nextIp() });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: "DEMO_FORBIDDEN" });
  });

  it("다른 리뷰어의 세션 목록을 볼 수 없다", async () => {
    const { cookie } = await demoUser();

    const res = await authCall("GET", "/list-sessions", undefined, {
      cookie,
      ip: nextIp(),
    });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: "DEMO_FORBIDDEN" });
  });

  it("일반 사용자는 자기 세션 목록을 볼 수 있다", async () => {
    const user = await createTestUser();

    const res = await authCall("GET", "/list-sessions", undefined, {
      cookie: user.cookie,
      ip: nextIp(),
    });

    expect(res.status).toBe(200);
  });

  it("세션이 끊기지 않는다(revoke 차단 확인)", async () => {
    const user = await demoUser();
    await authCall("POST", "/revoke-sessions", {}, { cookie: user.cookie });

    const me = await meRoute(apiRequest("/api/me", { user }), noParams);
    expect(me.status).toBe(200);
  });

  it("일반 사용자는 비밀번호를 바꿀 수 있다", async () => {
    const user = await createTestUser();

    const res = await authCall(
      "POST",
      "/change-password",
      { currentPassword: "password123", newPassword: "password456" },
      { cookie: user.cookie, ip: nextIp() },
    );

    expect(res.status).toBe(200);
  });

  it("테스트 계정도 표시 이름은 바꿀 수 있다", async () => {
    const { cookie } = await demoUser();

    const res = await authCall(
      "POST",
      "/update-user",
      { name: "리뷰어" },
      {
        cookie,
      },
    );

    expect(res.status).toBe(200);
  });
});

describe("GET /api/cron/demo-reset", () => {
  it.each([
    ["헤더 없음", undefined],
    ["틀린 비밀", "Bearer wrong"],
    ["Bearer 없음", CRON_SECRET],
  ])("%s → 401", async (_, authorization) => {
    const res = await readJson<ErrorBody>(await cron(authorization));

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("CRON_SECRET이 비어 있으면 항상 401", async () => {
    vi.stubEnv("CRON_SECRET", "");

    expect((await cron("Bearer ")).status).toBe(401);
  });

  it("테스트 계정을 시드 상태로 되돌리고 다른 사용자는 건드리지 않는다", async () => {
    const other = await createTestUser();
    await db.journal.create({
      data: {
        userId: other.id,
        studyDate: new Date("2026-12-01"),
        content: { type: "doc", version: 1, blocks: [] },
      },
    });
    const demo = await demoUser();
    // 리뷰어가 데이터를 바꾼다.
    await authCall(
      "POST",
      "/update-user",
      { name: "리뷰어" },
      {
        cookie: demo.cookie,
      },
    );
    await db.journal.deleteMany({ where: { userId: demo.id } });
    await db.category.deleteMany({ where: { userId: demo.id } });

    const res = await readJson<{ ok: boolean }>(
      await cron(`Bearer ${CRON_SECRET}`),
    );

    expect(res).toEqual({ status: 200, body: { ok: true } });
    expect(await journalTotal(demo)).toBe(SEED.journals.length);
    expect(await db.category.count({ where: { userId: demo.id } })).toBe(
      SEED.categories.length,
    );
    expect(await db.reviewSession.count({ where: { userId: demo.id } })).toBe(
      SEED.journals.flatMap((j) => j.sessions).length,
    );
    expect(await db.reviewSchedule.count({ where: { userId: demo.id } })).toBe(
      SEED.journals.filter((j) => j.nextReviewDate !== null).length,
    );
    expect(
      await db.user.findUnique({
        where: { id: demo.id },
        select: { name: true, isDemo: true },
      }),
    ).toEqual({ name: "테스트 계정", isDemo: true });
    // 보던 리뷰어의 세션은 유지된다.
    expect(
      (await meRoute(apiRequest("/api/me", { user: demo }), noParams)).status,
    ).toBe(200);
    // 다른 사용자 데이터는 그대로다.
    expect(await db.journal.count({ where: { userId: other.id } })).toBe(1);
  });

  it("테스트 계정이 없으면 만든다", async () => {
    expect((await cron(`Bearer ${CRON_SECRET}`)).status).toBe(200);

    const demo = await db.user.findFirstOrThrow({ where: { isDemo: true } });
    expect(await db.journal.count({ where: { userId: demo.id } })).toBe(
      SEED.journals.length,
    );
  });
});
