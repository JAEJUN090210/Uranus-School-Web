"use client";

import { ActionButton, ProgressCircle } from "@seed-design/react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { request } from "@/api";
import { ChangePassword } from "@/components/ChangePassword";
import { ToastProvider } from "@/components/Toast";
import { isSessionExpired, messageOf } from "@/errors";
import type { Me } from "./data";
import { Login } from "./Login";
import { Schools } from "./Schools";

type View =
  | { name: "loading" }
  | { name: "offline"; message: string }
  | { name: "login"; notice?: string }
  | { name: "changePassword" }
  | { name: "home"; me: Me };

/** 서비스 운영자의 화면. 학교를 등록하고 학교 관리자 계정을 발급한다. */
export function OperatorApp() {
  const [view, setView] = useState<View>({ name: "loading" });

  const fail = useCallback((reason: unknown) => {
    const message = messageOf(reason);
    setView(
      isSessionExpired(reason) ? { name: "login", notice: message } : { name: "offline", message },
    );
  }, []);
  /** 처음 열 때는 로그인이 없는 것이 당연하므로 끝났다고 알리지 않는다. */
  const enter = useCallback(
    async (quiet = false) => {
      setView({ name: "loading" });
      try {
        const me = await request<Me>("GET", "/operator/me");
        setView(me.mustChangePassword ? { name: "changePassword" } : { name: "home", me });
      } catch (reason) {
        if (quiet && isSessionExpired(reason)) setView({ name: "login" });
        else fail(reason);
      }
    },
    [fail],
  );
  useEffect(() => {
    enter(true);
  }, [enter]);

  const leave = async () => {
    setView({ name: "loading" });
    await request("POST", "/operator/logout").catch(() => {});
    setView({ name: "login" });
  };

  switch (view.name) {
    case "loading":
      return (
        <div className="center" role="status" aria-label="불러오는 중">
          <ProgressCircle.Root size="40" tone="neutral">
            <ProgressCircle.Track />
            <ProgressCircle.Range />
          </ProgressCircle.Root>
        </div>
      );
    case "offline":
      return (
        <div className="center">
          <p className="articleBody" role="alert">
            {view.message}
          </p>
          <ActionButton variant="neutralSolid" size="medium" onClick={() => enter(true)}>
            다시 연결하기
          </ActionButton>
        </div>
      );
    case "login":
      return <Login notice={view.notice} onLogin={() => enter()} />;
    case "changePassword":
      return (
        <ChangePassword
          path="/operator/password"
          onChanged={() => enter()}
          onExpired={fail}
          onLogout={leave}
        />
      );
    case "home":
      return (
        <Session onExpired={fail}>
          <Schools me={view.me} onLogout={leave} />
        </Session>
      );
  }
}

/** 로그인한 동안만 서버에서 받은 자료를 보관한다. */
function Session(props: { onExpired: (reason: unknown) => void; children: ReactNode }) {
  const [client] = useState(() => {
    const onError = (error: unknown) => {
      if (isSessionExpired(error)) props.onExpired(error);
    };
    return new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
      defaultOptions: { queries: { retry: false } },
    });
  });
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{props.children}</ToastProvider>
    </QueryClientProvider>
  );
}
