import { withAuth } from "@/server/http/handler";
import { getMe } from "@/server/services/me-service";

export const GET = withAuth(async ({ user }) =>
  Response.json(await getMe(user.id)),
);
