import { afterAll, beforeEach, vi } from "vitest";

import { db } from "@/lib/db";
import { testOutbox } from "@/lib/email";

import { requestHeaders } from "./helpers";

// next/headers는 Next 요청 컨텍스트 밖에서 동작하지 않는다. 테스트가 지정한 요청 헤더를 돌려준다.
vi.mock("next/headers", () => ({
  headers: async () => requestHeaders.current,
  cookies: async () => ({
    get: () => undefined,
    set: () => {},
    getAll: () => [],
  }),
}));

beforeEach(async () => {
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "users", "verifications", "rate_limits" RESTART IDENTITY CASCADE',
  );
  testOutbox.length = 0;
  requestHeaders.current = new Headers();
});

afterAll(async () => {
  await db.$disconnect();
});
