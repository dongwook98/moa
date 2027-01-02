import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { auth, type CurrentUser } from ".";

/** 현재 요청의 로그인 사용자. 없으면 null. 서버 컴포넌트와 Route Handler에서 쓴다. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** 로그인 사용자가 필요한 서버 컴포넌트용. 없으면 로그인 화면으로 보낸다. */
export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  }
  return user;
}
