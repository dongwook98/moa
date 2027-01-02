import { withAuth } from "@/server/http/handler";
import { purgeFromTrash } from "@/server/services/trash-service";

export const DELETE = withAuth<{ id: string }>(async ({ params, user }) => {
  await purgeFromTrash(user.id, params.id);
  return new Response(null, { status: 204 });
});
