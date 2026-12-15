"use client";

import { XIcon } from "lucide-react";
import { useCallback, useSyncExternalStore } from "react";

/** 닫은 사용자에게는 이 브라우저에서 다시 보이지 않는다. 같은 브라우저의 다른 계정과 섞이지 않게 사용자별로 둔다. */
const storageKey = (userId: string) => `moa:verify-email-notice:${userId}`;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * 이메일 미인증 사용자 안내 한 줄(SCREENS §2 가입, D7 soft 인증).
 * 서버 렌더에서는 숨겨 두고 브라우저에서 닫은 기록이 없을 때만 보여 준다.
 */
export function VerifyEmailNotice({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(storageKey(userId)) !== null,
    () => true,
  );

  const dismiss = useCallback(() => {
    localStorage.setItem(storageKey(userId), "1");
    listeners.forEach((listener) => listener());
  }, [userId]);

  if (dismissed) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg bg-selected py-1 pr-1 pl-4 text-[14px] text-text"
    >
      <p className="min-w-0 flex-1 py-2">
        <span className="font-semibold break-all">{email}</span>로 인증 메일을
        보냈어요. 메일함을 확인해 주세요.
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="인증 안내 닫기"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted outline-none hover:bg-surface-soft hover:text-text focus-visible:ring-2 focus-visible:ring-ring"
      >
        <XIcon className="size-4" aria-hidden />
      </button>
    </div>
  );
}
