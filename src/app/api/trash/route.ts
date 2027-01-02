import { trashListQuerySchema } from "@/lib/validations/trash";
import { parseQuery, withAuth } from "@/server/http/handler";
import { emptyTrash, listTrash } from "@/server/services/trash-service";

export const GET = withAuth(async ({ request, user }) => {
  const { page } = parseQuery(request, trashListQuerySchema);
  return Response.json(await listTrash(user.id, page));
});

export const DELETE = withAuth(async ({ user }) => {
  await emptyTrash(user.id);
  return new Response(null, { status: 204 });
});
