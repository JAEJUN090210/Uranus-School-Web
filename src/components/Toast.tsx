"use client";

import { Snackbar, useSnackbarAdapter } from "@seed-design/react";
import { type ReactNode, useCallback } from "react";

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <Snackbar.RootProvider>
      {children}
      <Snackbar.Region>
        <Snackbar.Renderer />
      </Snackbar.Region>
    </Snackbar.RootProvider>
  );
}

/** 행동의 결과를 화면 아래에 잠깐 알려준다. */
export function useToast() {
  const { create } = useSnackbarAdapter();
  return useCallback(
    (message: string, variant: "default" | "critical" = "default") =>
      create({
        strategy: "immediate",
        timeout: variant === "critical" ? 8000 : 3000,
        render: () => (
          <Snackbar.Root variant={variant}>
            <Snackbar.Content>
              <Snackbar.Message>{message}</Snackbar.Message>
            </Snackbar.Content>
          </Snackbar.Root>
        ),
      }),
    [create],
  );
}
