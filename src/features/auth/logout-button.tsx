"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

export function LogoutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await authClient.signOut();
        // 다른 사용자의 캐시가 남지 않도록 비운다(API.md §3).
        queryClient.clear();
        router.replace("/login");
        router.refresh();
      }}
    >
      로그아웃
    </Button>
  );
}
