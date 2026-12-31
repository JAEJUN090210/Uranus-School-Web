import { ActionButton } from "@seed-design/react";
import { request } from "@uranus/shared/api";
import type { LoginProps } from "@uranus/shared/components/Account";
import { Entrance } from "@uranus/shared/components/Entrance";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { messageOf } from "@uranus/shared/errors";
import { useState } from "react";

export function Login(props: LoginProps) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(props.notice);
  // 비어 있는 칸은 로그인을 누른 뒤에만 알려준다.
  const [checked, setChecked] = useState(false);

  const submit = async () => {
    if (pending) return;
    setChecked(true);
    if (!loginId.trim() || !password) return;
    setPending(true);
    setError(undefined);
    try {
      await request("POST", "/operator/login", { loginId: loginId.trim(), password });
      props.onLogin();
    } catch (reason) {
      setPassword("");
      setChecked(false);
      setError(messageOf(reason));
      setPending(false);
    }
  };
  return (
    <Entrance
      title="운영자 로그인"
      description="학교를 등록하고 학교 관리자 계정을 발급해요."
      onSubmit={submit}
    >
      {error && <Notice tone="critical">{error}</Notice>}
      <FormField
        label="아이디"
        error={checked && !loginId.trim() ? "아이디를 입력해 주세요." : undefined}
        value={loginId}
        onValueChange={setLoginId}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={50}
        autoFocus
      />
      <FormField
        label="비밀번호"
        error={checked && !password ? "비밀번호를 입력해 주세요." : undefined}
        type="password"
        value={password}
        onValueChange={setPassword}
        autoComplete="current-password"
        maxLength={200}
      />
      <ActionButton type="submit" variant="brandSolid" size="large" loading={pending}>
        로그인
      </ActionButton>
    </Entrance>
  );
}
