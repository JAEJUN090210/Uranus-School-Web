"use client";

import { ActionButton } from "@seed-design/react";
import { useState } from "react";
import { request } from "../api";
import { isSessionExpired, messageOf } from "../errors";
import { Entrance } from "./Entrance";
import { FormField } from "./FormField";
import { Notice } from "./Notice";

interface Props {
  /** 비밀번호를 바꾸는 주소. */
  path: string;
  onChanged: () => void;
  onExpired: (reason: unknown) => void;
  onLogout: () => void;
}

/** 서버와 같은 조건을 먼저 확인해 바로 알려준다. */
export const isStrong = (password: string) =>
  password.length >= 8 &&
  /[A-Za-z]/.test(password) &&
  /[0-9]/.test(password) &&
  /[^\p{L}\p{N}\s]/u.test(password);

/** 임시 비밀번호로 로그인하면 다른 화면보다 먼저 나온다. */
export function ChangePassword({ path, onChanged, onExpired, onLogout }: Props) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [checked, setChecked] = useState(false);

  const policy = "영문, 숫자, 특수문자를 모두 넣어 8자 이상으로 정해 주세요.";

  const submit = async () => {
    if (pending) return;
    setChecked(true);
    if (!current || !isStrong(next) || next !== again) return;
    setPending(true);
    setError(undefined);
    try {
      await request("POST", path, { currentPassword: current, newPassword: next });
      onChanged();
    } catch (reason) {
      if (isSessionExpired(reason)) return onExpired(reason);
      setError(messageOf(reason));
      setPending(false);
    }
  };

  return (
    <Entrance
      title="새 비밀번호를 정해 주세요"
      description="받은 임시 비밀번호는 한 번만 쓸 수 있어요."
      onSubmit={submit}
    >
      {error && <Notice tone="critical">{error}</Notice>}
      <FormField
        label="지금 비밀번호"
        error={checked && !current ? "지금 비밀번호를 입력해 주세요." : undefined}
        type="password"
        value={current}
        onValueChange={setCurrent}
        autoComplete="current-password"
        maxLength={200}
        autoFocus
      />
      <FormField
        label="새 비밀번호"
        description={policy}
        error={checked && !isStrong(next) ? policy : undefined}
        type="password"
        value={next}
        onValueChange={setNext}
        autoComplete="new-password"
        maxLength={72}
      />
      <FormField
        label="새 비밀번호 한 번 더"
        error={checked && next !== again ? "새 비밀번호와 똑같이 입력해 주세요." : undefined}
        type="password"
        value={again}
        onValueChange={setAgain}
        autoComplete="new-password"
        maxLength={72}
      />
      <ActionButton type="submit" variant="brandSolid" size="large" loading={pending}>
        비밀번호 바꾸기
      </ActionButton>
      <ActionButton type="button" variant="ghost" size="medium" onClick={onLogout}>
        로그아웃
      </ActionButton>
    </Entrance>
  );
}
