import { categoryInputSchema } from "@/lib/validations/category";
import { parseJsonBody, withAuth } from "@/server/http/handler";
import {
  createCategory,
  listCategories,
} from "@/server/services/category-service";

export const GET = withAuth(async ({ user }) =>
  Response.json(await listCategories(user.id)),
);

export const POST = withAuth(async ({ request, user }) => {
  const input = await parseJsonBody(request, categoryInputSchema);
  return Response.json(await createCategory(user.id, input), { status: 201 });
});
