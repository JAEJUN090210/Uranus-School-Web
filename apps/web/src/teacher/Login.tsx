import { ActionButton } from "@seed-design/react";
import { request } from "@uranus/shared/api";
import type { LoginProps } from "@uranus/shared/components/Account";
import { CheckField } from "@uranus/shared/components/CheckField";
import { Entrance } from "@uranus/shared/components/Entrance";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { messageOf } from "@uranus/shared/errors";
import Link from "next/link";
import { useState } from "react";
import { storage } from "@/shared/saved";

const CODE = "teacher-school-code";

/** 이 화면에서만 다르게 적을 문장. */
const MESSAGES = {
  INVALID_CREDENTIALS: "학교 코드, 아이디, 비밀번호를 다시 확인해 주세요.",
  ACCOUNT_LOCKED:
    "여러 번 틀려서 30분 동안 로그인할 수 없어요. 급하면 학교 관리자에게 비밀번호 초기화를 요청해 주세요.",
};

/** 로그인을 유지하지 않으면 학교 코드도 남기지 않는다. */
export function Login({ notice, onLogin }: LoginProps) {
  const [code, setCode] = useState(() => storage.get(CODE) ?? "");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(notice);
  // 비어 있는 칸은 로그인을 누른 뒤에만 알려준다.
  const [checked, setChecked] = useState(false);

  const missing = (value: string, message: string) =>
    checked && !value.trim() ? message : undefined;

  const submit = async () => {
    if (pending) return;
    setChecked(true);
    if (!code.trim() || !loginId.trim() || !password) return;
    setPending(true);
    setError(undefined);
    try {
      await request("POST", "/teacher/login", {
        schoolCode: code.trim(),
        loginId: loginId.trim(),
        password,
        keep,
      });
      if (keep) storage.set(CODE, code.trim());
      else storage.remove(CODE);
      onLogin();
    } catch (reason) {
      setPassword("");
      setChecked(false);
      setError(messageOf(reason, MESSAGES));
      setPending(false);
    }
  };

  return (
    <Entrance
      title="선생님, 안녕하세요"
      description="학교에서 받은 정보로 로그인해 주세요."
      onSubmit={submit}
      corner={<Link href="/">학생 시간표</Link>}
    >
      {error && <Notice tone="critical">{error}</Notice>}
      <FormField
        label="학교 코드"
        error={missing(code, "학교 코드를 입력해 주세요.")}
        value={code}
        onValueChange={(value) => setCode(value.toUpperCase())}
        autoComplete="off"
        spellCheck={false}
        maxLength={20}
        autoFocus={!code}
      />
      <FormField
        label="아이디"
        error={missing(loginId, "아이디를 입력해 주세요.")}
        value={loginId}
        onValueChange={setLoginId}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={50}
        autoFocus={!!code}
      />
      <FormField
        label="비밀번호"
        error={missing(password, "비밀번호를 입력해 주세요.")}
        type="password"
        value={password}
        onValueChange={setPassword}
        autoComplete="current-password"
        maxLength={200}
      />
      <div>
        <CheckField label="로그인 유지" checked={keep} onCheckedChange={setKeep} />
        <p className="t4Regular muted">
          {keep
            ? "30일 동안 다시 로그인하지 않아도 돼요. 함께 쓰는 컴퓨터라면 꺼 주세요."
            : "브라우저를 닫으면 로그아웃돼요."}
        </p>
      </div>
      <ActionButton type="submit" variant="brandSolid" size="large" loading={pending}>
        로그인
      </ActionButton>
      <p className="t4Regular muted">비밀번호를 잊었다면 학교 관리자에게 초기화를 요청해 주세요.</p>
    </Entrance>
  );
}
