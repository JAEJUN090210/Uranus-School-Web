"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@uranus/shared/components/Toast";
import { isSessionExpired } from "@uranus/shared/errors";
import { type ReactNode, useState } from "react";
import { ME } from "./data";

/** 로그인이 끝나면 어느 화면에서든 로그인하기 전으로 돌아간다. */
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => {
    const onError = (error: unknown) => {
      if (isSessionExpired(error)) client.setQueryData(ME, null);
    };
    const client: QueryClient = new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
      defaultOptions: { queries: { retry: false } },
    });
    return client;
  });
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
