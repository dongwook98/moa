import { journalPatchSchema } from "@/lib/validations/journal";
import { parseJsonBody, withAuth } from "@/server/http/handler";
import {
  deleteJournal,
  getJournal,
  updateJournal,
} from "@/server/services/journal-service";

type Params = { id: string };

export const GET = withAuth<Params>(async ({ params, user }) =>
  Response.json(await getJournal(user.id, params.id)),
);

export const PATCH = withAuth<Params>(async ({ request, params, user }) => {
  const patch = await parseJsonBody(request, journalPatchSchema);
  return Response.json(await updateJournal(user.id, params.id, patch));
});

export const DELETE = withAuth<Params>(async ({ params, user }) => {
  await deleteJournal(user.id, params.id);
  return new Response(null, { status: 204 });
});
