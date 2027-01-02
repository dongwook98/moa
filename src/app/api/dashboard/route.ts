import { withAuth } from "@/server/http/handler";
import { getDashboard } from "@/server/services/dashboard-service";

export const GET = withAuth(async ({ user }) =>
  Response.json(await getDashboard(user.id)),
);
