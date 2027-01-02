import { timingSafeEqual } from "node:crypto";

/** Vercel Cron이 보내는 Authorization 헤더와 비교한다. 비밀이 비어 있으면 항상 거부한다. */
export function isCronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
