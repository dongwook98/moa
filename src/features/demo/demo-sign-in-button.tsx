"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormAlert } from "@/components/form/form-parts";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { startDemoSession } from "./queries";

/** [테스트 계정으로 체험](SCREENS.md §1·§2). 누르면 바로 테스트 계정으로 들어간다. */
export function DemoSignInButton({
  next,
  className,
}: {
  next: string;
  className?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const signIn = useMutation({
    mutationFn: startDemoSession,
    onMutate: () => setError(null),
    onError: (cause) => {
      setError(
        cause instanceof ApiClientError
          ? cause.message
          : "문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
      );
    },
    onSuccess: () => {
      // 이전 사용자의 캐시가 테스트 계정 화면에 섞이지 않게 비운다.
      queryClient.clear();
      router.replace(next);
      router.refresh();
    },
  });
  // 성공 후 화면이 바뀌기 전까지도 다시 누르지 못하게 둔다.
  const pending = signIn.isPending || signIn.isSuccess;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <Button
        variant="secondary"
        className="relative w-full"
        disabled={pending}
        aria-busy={pending}
        onClick={() => signIn.mutate()}
      >
        <span className={pending ? "invisible" : undefined}>
          테스트 계정으로 체험
        </span>
        {pending ? (
          <LoaderCircle aria-hidden className="absolute size-5 animate-spin" />
        ) : null}
      </Button>
    </div>
  );
}
