import { expiredSessionCookies } from "@/lib/auth/cookies";
import {
  deleteAccountInputSchema,
  nameInputSchema,
} from "@/lib/validations/me";
import { parseJsonBody, withAuth } from "@/server/http/handler";
import {
  deleteMyAccount,
  getMe,
  updateMyName,
} from "@/server/services/me-service";

export const GET = withAuth(async ({ user }) =>
  Response.json(await getMe(user.id)),
);

export const PATCH = withAuth(async ({ request, user }) => {
  const { name } = await parseJsonBody(request, nameInputSchema);
  return Response.json(await updateMyName(user.id, name));
});

export const DELETE = withAuth(async ({ request, user }) => {
  const { confirmEmail } = await parseJsonBody(
    request,
    deleteAccountInputSchema,
  );
  await deleteMyAccount(user.id, confirmEmail);
  // 세션 행은 CASCADE로 지워졌다. 브라우저 쿠키도 만료시킨다.
  const headers = new Headers();
  for (const cookie of expiredSessionCookies()) {
    headers.append("set-cookie", cookie);
  }
  return new Response(null, { status: 204, headers });
});
