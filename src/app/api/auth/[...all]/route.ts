import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";
import { toRateLimitedFormat } from "@/server/http/errors";

const handlers = toNextJsHandler(auth);

export async function GET(request: Request) {
  return toRateLimitedFormat(await handlers.GET(request));
}

export async function POST(request: Request) {
  return toRateLimitedFormat(await handlers.POST(request));
}
