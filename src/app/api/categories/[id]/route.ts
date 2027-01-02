import { categoryPatchSchema } from "@/lib/validations/category";
import { parseJsonBody, withAuth } from "@/server/http/handler";
import {
  deleteCategory,
  updateCategory,
} from "@/server/services/category-service";

type Params = { id: string };

export const PATCH = withAuth<Params>(async ({ request, params, user }) => {
  const patch = await parseJsonBody(request, categoryPatchSchema);
  return Response.json(await updateCategory(user.id, params.id, patch));
});

export const DELETE = withAuth<Params>(async ({ params, user }) => {
  await deleteCategory(user.id, params.id);
  return new Response(null, { status: 204 });
});
