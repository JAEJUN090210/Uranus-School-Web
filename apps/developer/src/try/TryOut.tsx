"use client";

import { ActionButton, Badge } from "@seed-design/react";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { SelectField } from "@uranus/shared/components/SelectField";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { addressOf, ENDPOINTS, exampleOf, GROUPS } from "@/docs/endpoints";
import { Code } from "@/portal/Code";
import styles from "./TryOut.module.css";

type Result =
  { kind: "answer"; status: number; time: number; body: string } | { kind: "disconnected" };

const OPTIONS = GROUPS.flatMap((group) =>
  group.endpoints.map((endpoint) => ({
    value: endpoint.id,
    label: group.permission ? `${endpoint.title} (승인 필요)` : endpoint.title,
  })),
);

/** 키와 학교 코드를 넣어 실제로 불러 본다. 적은 키는 이 화면에만 있고 저장하지 않는다. */
export function TryOut({ base }: { base: string }) {
  const router = useRouter();
  const picked = useSearchParams().get("api");
  const endpoint = ENDPOINTS.find((item) => item.id === picked) ?? ENDPOINTS[0];
  if (!endpoint) throw new Error("조회가 없습니다.");
  const [key, setKey] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  // 조회를 바꿔도 학년과 반처럼 같은 이름의 값은 이어서 쓴다. id는 가리키는 것이 달라 지운다.
  const [values, setValues] = useState<Record<string, string>>({ grade: "1", number: "1" });
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result>();
  const latest = useRef(0);

  const address = addressOf(endpoint, values);
  const missing = (name: string) => !values[name]?.trim();
  const choose = (id: string) => {
    latest.current += 1;
    setPending(false);
    setResult(undefined);
    setChecked(false);
    setValues(({ id: _, ...rest }) => rest);
    router.replace(`/try?api=${id}`, { scroll: false });
  };
  const send = async (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    const incomplete = endpoint.params.some((param) => param.required && missing(param.name));
    if (pending || !key.trim() || !schoolCode.trim() || incomplete) return;
    const turn = ++latest.current;
    setPending(true);
    setResult(undefined);
    const next = await ask(address, key.trim(), schoolCode.trim());
    // 기다리는 동안 다른 조회를 골랐으면 버린다.
    if (turn !== latest.current) return;
    setResult(next);
    setPending(false);
  };
  return (
    <main className={styles.page}>
      <form className={styles.form} onSubmit={send} noValidate>
        <h1 className="t8Bold">시험해 보기</h1>
        <FormField
          label="API 키"
          description="적은 키는 저장하지 않아요."
          error={checked && !key.trim() ? "API 키를 입력해 주세요." : undefined}
          value={key}
          onValueChange={setKey}
          type="password"
          autoComplete="off"
          spellCheck={false}
          maxLength={200}
        />
        <FormField
          label="학교 코드"
          error={checked && !schoolCode.trim() ? "학교 코드를 입력해 주세요." : undefined}
          value={schoolCode}
          onValueChange={(value) => setSchoolCode(value.toUpperCase())}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
        />
        <SelectField label="조회" value={endpoint.id} options={OPTIONS} onValueChange={choose} />
        {endpoint.params.map((param) => (
          <FormField
            key={param.name}
            label={param.required ? param.name : `${param.name} (선택)`}
            description={param.description}
            error={
              checked && param.required && missing(param.name)
                ? `${param.name} 값을 입력해 주세요.`
                : undefined
            }
            placeholder={param.required ? undefined : param.example}
            value={values[param.name] ?? ""}
            onValueChange={(value) => setValues((now) => ({ ...now, [param.name]: value }))}
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
          />
        ))}
        <ActionButton type="submit" variant="brandSolid" size="large" loading={pending}>
          보내기
        </ActionButton>
        <p className="t3Regular muted">실제로 부르므로 호출 수에 들어가요.</p>
      </form>
      <div className={styles.result}>
        <section>
          <h2 className="t6Bold">요청</h2>
          <Code label="요청" copy>
            {exampleOf("curl", `${base}${address}`)}
          </Code>
        </section>
        <section aria-live="polite">
          <h2 className="t6Bold">응답</h2>
          {!result && (
            <p className={`t5Regular ${styles.empty}`}>
              {pending ? "기다리고 있어요." : "보내면 여기에 응답이 나와요."}
            </p>
          )}
          {result?.kind === "disconnected" && (
            <Notice tone="critical">서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.</Notice>
          )}
          {result?.kind === "answer" && (
            <>
              <div className={styles.status}>
                <Badge.Root
                  variant="weak"
                  size="large"
                  tone={result.status < 400 ? "positive" : "critical"}
                >
                  <Badge.Label>{result.status}</Badge.Label>
                </Badge.Root>
                <span className="t4Regular muted">{result.time.toLocaleString("ko-KR")}ms</span>
              </div>
              <Code label="응답" copy>
                {result.body}
              </Code>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

async function ask(address: string, key: string, schoolCode: string): Promise<Result> {
  const started = performance.now();
  try {
    const response = await fetch(`/api/try${address}`, {
      // 헤더에 넣을 수 없는 글자를 적으면 여기에서 실패하므로 먼저 바꾼다.
      headers: {
        "x-uranus": "web",
        "x-api-key": encodeURIComponent(key),
        "x-school-code": encodeURIComponent(schoolCode),
      },
    });
    const text = await response.text();
    if (response.status === 502) return { kind: "disconnected" };
    return {
      kind: "answer",
      status: response.status,
      time: Math.round(performance.now() - started),
      body: pretty(text),
    };
  } catch {
    return { kind: "disconnected" };
  }
}

function pretty(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
