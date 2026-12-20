import { withAuth } from "@/server/http/handler";
import { restoreFromTrash } from "@/server/services/trash-service";

export const POST = withAuth<{ id: string }>(async ({ params, user }) => {
  await restoreFromTrash(user.id, params.id);
  return new Response(null, { status: 204 });
});
