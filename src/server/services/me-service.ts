import { ApiError } from "@/server/http/errors";
import { findUserProfile } from "@/server/repositories/user-repository";

/** GET /api/me 응답. docs/API.md §10 */
export type Me = {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  hasPassword: boolean;
};

export async function getMe(userId: string): Promise<Me> {
  const user = await findUserProfile(userId);
  if (!user) throw new ApiError("NOT_FOUND");
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isDemo: user.isDemo,
    hasPassword: user.accounts.length > 0,
  };
}
