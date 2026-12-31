"use client";

import { ActionButton, ProgressCircle } from "@seed-design/react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { request } from "@/api";
import { isSessionExpired, messageOf } from "@/errors";
import { ChangePassword } from "./ChangePassword";
import { ToastProvider } from "./Toast";

type View<Me> =
  | { name: "loading" }
  | { name: "offline"; message: string }
  | { name: "login"; notice?: string }
  | { name: "changePassword" }
  | { name: "home"; me: Me };

export interface LoginProps {
  /** 로그아웃된 이유처럼 화면을 열 때 보여줄 안내. */
  notice?: string;
  onLogin: () => void;
}

/** 로그인, 첫 비밀번호 변경, 로그인한 뒤의 화면을 차례로 보여준다. */
export function Account<Me extends { mustChangePassword: boolean }>(props: {
  /** 로그인하는 사람의 주소. */
  base: "/operator" | "/teacher";
  login: (props: LoginProps) => ReactNode;
  children: (me: Me, onLogout: () => void) => ReactNode;
}) {
  const { base } = props;
  const [view, setView] = useState<View<Me>>({ name: "loading" });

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
        const me = await request<Me>("GET", `${base}/me`);
        setView(me.mustChangePassword ? { name: "changePassword" } : { name: "home", me });
      } catch (reason) {
        if (quiet && isSessionExpired(reason)) setView({ name: "login" });
        else fail(reason);
      }
    },
    [base, fail],
  );
  useEffect(() => {
    enter(true);
  }, [enter]);

  const leave = async () => {
    setView({ name: "loading" });
    await request("POST", `${base}/logout`).catch(() => {});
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
      return props.login({ notice: view.notice, onLogin: () => enter() });
    case "changePassword":
      return (
        <ChangePassword
          path={`${base}/password`}
          onChanged={() => enter()}
          onExpired={fail}
          onLogout={leave}
        />
      );
    case "home":
      return <Session onExpired={fail}>{props.children(view.me, leave)}</Session>;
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
      // 열려 있는 동안 받은 것을 기억해 연결이 끊겨도 보여준다.
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
  });
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{props.children}</ToastProvider>
    </QueryClientProvider>
  );
}
