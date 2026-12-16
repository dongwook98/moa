import { afterEach, describe, expect, it, vi } from "vitest";

import { isCronAuthorized } from "./cron-auth";

function request(authorization?: string) {
  return new Request("http://localhost/api/cron/demo-reset", {
    headers: authorization ? { authorization } : {},
  });
}

describe("isCronAuthorized", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("Bearer 비밀이 같으면 true", () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect(isCronAuthorized(request("Bearer s3cret"))).toBe(true);
  });

  it("비밀이 다르거나 헤더가 없으면 false", () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect(isCronAuthorized(request("Bearer wrong!"))).toBe(false);
    expect(isCronAuthorized(request("s3cret"))).toBe(false);
    expect(isCronAuthorized(request())).toBe(false);
  });

  it("CRON_SECRET이 비어 있으면 항상 false", () => {
    vi.stubEnv("CRON_SECRET", "");
    expect(isCronAuthorized(request("Bearer "))).toBe(false);
  });
});
