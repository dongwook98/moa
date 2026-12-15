"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

const PROVIDERS = [
  { id: "google", label: "Google로 계속하기" },
  { id: "github", label: "GitHub로 계속하기" },
] as const;

/** 프리뷰 배포처럼 OAuth를 쓰지 않는 환경에서는 숨긴다(D25). */
export const OAUTH_ENABLED = process.env.NEXT_PUBLIC_OAUTH_ENABLED === "true";

export function OAuthButtons({ next }: { next: string }) {
  const [pending, setPending] = useState<string | null>(null);
  if (!OAUTH_ENABLED) return null;

  return (
    <div className="flex flex-col gap-2">
      {PROVIDERS.map((provider) => (
        <Button
          key={provider.id}
          type="button"
          variant="outline"
          className="w-full"
          disabled={pending !== null}
          onClick={async () => {
            setPending(provider.id);
            const { error } = await authClient.signIn.social({
              provider: provider.id,
              callbackURL: next,
            });
            if (error) setPending(null);
          }}
        >
          {provider.label}
        </Button>
      ))}
    </div>
  );
}
