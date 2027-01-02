import { z } from "zod";

import { ApiError } from "./errors";

/** URL의 id가 UUID가 아니면 DB에 묻기 전에 없는 리소스(404)로 처리한다. */
export function assertUuidOr404(id: string) {
  if (!z.uuid().safeParse(id).success) throw new ApiError("NOT_FOUND");
}
