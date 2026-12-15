import { reviewSessionInputSchema } from "@/lib/validations/review";
import { parseJsonBody, withAuth } from "@/server/http/handler";
import { completeReview } from "@/server/services/review-service";

type Params = { id: string };

export const POST = withAuth<Params>(async ({ request, params, user }) => {
  const input = await parseJsonBody(request, reviewSessionInputSchema);
  return Response.json(await completeReview(user.id, params.id, input), {
    status: 201,
  });
});
