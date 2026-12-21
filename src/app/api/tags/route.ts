import { tagSearchQuerySchema } from "@/lib/validations/category";
import { parseQuery, withAuth } from "@/server/http/handler";
import { searchTags } from "@/server/services/tag-service";

export const GET = withAuth(async ({ request, user }) => {
  const { q } = parseQuery(request, tagSearchQuerySchema);
  return Response.json(await searchTags(user.id, q));
});
