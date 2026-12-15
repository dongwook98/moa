import { reviewListQuerySchema } from "@/lib/validations/review";
import { parseQuery, withAuth } from "@/server/http/handler";
import {
  listDoneReviews,
  listTodayReviews,
  listUpcomingReviews,
} from "@/server/services/review-service";

export const GET = withAuth(async ({ request, user }) => {
  const { tab, page } = parseQuery(request, reviewListQuerySchema);
  switch (tab) {
    case "today":
      return Response.json(await listTodayReviews(user.id));
    case "upcoming":
      return Response.json(await listUpcomingReviews(user.id, page));
    case "done":
      return Response.json(await listDoneReviews(user.id, page));
  }
});
