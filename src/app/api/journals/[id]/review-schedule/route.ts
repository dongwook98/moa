import { reviewScheduleInputSchema } from "@/lib/validations/review";
import { parseJsonBody, withAuth } from "@/server/http/handler";
import {
  removeReviewSchedule,
  setReviewSchedule,
} from "@/server/services/review-service";

type Params = { id: string };

export const PUT = withAuth<Params>(async ({ request, params, user }) => {
  const input = await parseJsonBody(request, reviewScheduleInputSchema);
  return Response.json(await setReviewSchedule(user.id, params.id, input));
});

export const DELETE = withAuth<Params>(async ({ params, user }) => {
  await removeReviewSchedule(user.id, params.id);
  return new Response(null, { status: 204 });
});
