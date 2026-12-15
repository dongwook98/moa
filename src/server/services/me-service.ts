import { isSameEmail } from "@/lib/validations/me";
import { ApiError } from "@/server/http/errors";
import {
  deleteUserCascade,
  findLinkedProviders,
  findUserProfile,
  updateUserName,
} from "@/server/repositories/user-repository";

import { assertNotDemo } from "./demo-service";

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

/** 표시 이름 변경. 테스트 계정도 허용한다(API.md §10). */
export async function updateMyName(userId: string, name: string): Promise<Me> {
  await updateUserName(userId, name);
  return getMe(userId);
}

/** 설정 화면의 연결된 계정 표시용. */
export function getLinkedProviders(userId: string) {
  return findLinkedProviders(userId);
}

/** 계정 삭제. 이메일 확인이 맞아야 하고 테스트 계정은 막는다(API.md §10, D23). */
export async function deleteMyAccount(userId: string, confirmEmail: string) {
  const me = await getMe(userId);
  assertNotDemo(me);
  if (!isSameEmail(confirmEmail, me.email)) {
    throw new ApiError("VALIDATION_FAILED", undefined, {
      confirmEmail: "이메일이 일치하지 않아요.",
    });
  }
  await deleteUserCascade(userId);
}
