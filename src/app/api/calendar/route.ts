import { calendarQuerySchema } from "@/lib/validations/calendar";
import { parseQuery, withAuth } from "@/server/http/handler";
import { getCalendarMonth } from "@/server/services/calendar-service";

export const GET = withAuth(async ({ request, user }) => {
  const { month } = parseQuery(request, calendarQuerySchema);
  return Response.json(await getCalendarMonth(user.id, month));
});
