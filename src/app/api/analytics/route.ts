import { analyticsQuerySchema } from "@/lib/validations/analytics";
import { parseQuery, withAuth } from "@/server/http/handler";
import { getAnalytics } from "@/server/services/analytics-service";

export const GET = withAuth(async ({ request, user }) =>
  Response.json(
    await getAnalytics(user.id, parseQuery(request, analyticsQuerySchema)),
  ),
);
