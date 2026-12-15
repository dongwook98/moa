import {
  journalInputSchema,
  journalListQuerySchema,
} from "@/lib/validations/journal";
import { parseJsonBody, parseQuery, withAuth } from "@/server/http/handler";
import { createJournal, listJournals } from "@/server/services/journal-service";

export const GET = withAuth(async ({ request, user }) =>
  Response.json(
    await listJournals(user.id, parseQuery(request, journalListQuerySchema)),
  ),
);

export const POST = withAuth(async ({ request, user }) => {
  const input = await parseJsonBody(request, journalInputSchema);
  return Response.json(await createJournal(user.id, input), { status: 201 });
});
