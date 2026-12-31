"use client";

import { ActionButton, Badge } from "@seed-design/react";
import type { ApiKey } from "@uranus/shared/apiKeys";
import { Notice } from "@uranus/shared/components/Notice";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { type Issued, type Me, messageOf, useKeys, useMe } from "@/portal/data";
import { Loading } from "@/portal/Loading";
import { KeyDetail } from "./KeyDetail";
import { KeyForm } from "./KeyForm";
import styles from "./Keys.module.css";
import { SecretDialog } from "./SecretDialog";

const NEW = "new";
const MAX_KEYS = 5;

const LOGIN_FAILURES: Record<string, string> = {
  cancelled: "GitHub 로그인을 취소했어요.",
  failed: "GitHub 로그인을 마치지 못했어요. 다시 로그인해 주세요.",
  unavailable: "지금은 GitHub으로 로그인할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

/** 로그인한 개발자의 키. 로그인하지 않았으면 로그인을 안내한다. */
export function Keys() {
  const me = useMe();
  const failure = LOGIN_FAILURES[useSearchParams().get("login") ?? ""];
  if (me.data) return <KeyList me={me.data} />;
  if (me.isPending) return <Loading />;
  return (
    <main className={styles.login}>
      <h1 className="t8Bold">내 키</h1>
      <p className="articleBody">로그인하면 키를 만들고 관리할 수 있어요.</p>
      {me.error ? <Notice tone="critical">{messageOf(me.error)}</Notice> : null}
      {failure && !me.error && <Notice tone="critical">{failure}</Notice>}
      <ActionButton asChild variant="brandSolid" size="large">
        <a href="/api/auth/login">GitHub으로 로그인</a>
      </ActionButton>
    </main>
  );
}

/** 고른 키를 주소에 적어 뒤로 가기로 돌아올 수 있다. */
function KeyList({ me }: { me: Me }) {
  const router = useRouter();
  const picked = useSearchParams().get("key") ?? undefined;
  const open = (key?: string) => router.push(key ? `/keys?key=${key}` : "/keys", { scroll: false });
  const keys = useKeys();
  const [issued, setIssued] = useState<Issued>();
  const selected = keys.data?.find((key) => key.id === picked);
  const full = (keys.data?.length ?? 0) >= MAX_KEYS;

  return (
    <main className={styles.page}>
      {me.block && (
        <Notice tone="critical">
          {`운영자가 사용을 제한해서 모든 키가 막혔어요.\n이유: ${me.block.reason}`}
        </Notice>
      )}
      <div className={styles.content} data-picked={picked ? "" : undefined}>
        <section className={`${styles.card} ${styles.list}`} aria-label="키 목록">
          <div className={styles.title}>
            <h1 className="screenTitle">내 키</h1>
            <ActionButton
              variant="neutralWeak"
              size="medium"
              disabled={!!me.block || full || !keys.data}
              onClick={() => open(NEW)}
            >
              키 만들기
            </ActionButton>
          </div>
          {keys.error ? <Notice tone="critical">{messageOf(keys.error)}</Notice> : null}
          {full && <p className="t4Regular muted">키는 {MAX_KEYS}개까지 만들 수 있어요.</p>}
          {keys.data?.length === 0 && (
            <p className={`t5Regular ${styles.empty}`}>아직 만든 키가 없어요.</p>
          )}
          <ul className={styles.items}>
            {keys.data?.map((key) => (
              <li key={key.id}>
                <button
                  type="button"
                  className={styles.item}
                  aria-current={key.id === picked ? "true" : undefined}
                  onClick={() => open(key.id)}
                >
                  <span className="t5Bold">{key.name}</span>
                  <StatusBadge apiKey={key} blocked={!!me.block} />
                  <span className="t3Regular muted">{key.school.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className={`${styles.card} ${styles.detail}`} aria-label="키 관리">
          <div className={styles.back}>
            <ActionButton variant="ghost" size="small" onClick={() => open()}>
              키 목록으로
            </ActionButton>
          </div>
          {picked === NEW && (
            <KeyForm
              onCreated={(created) => {
                setIssued(created);
                open(created.key.id);
              }}
              onCancel={() => open()}
            />
          )}
          {selected && (
            <KeyDetail
              key={selected.id}
              apiKey={selected}
              blocked={!!me.block}
              onIssued={setIssued}
              onDeleted={() => open()}
            />
          )}
          {picked && picked !== NEW && keys.data && !selected && (
            <p className={`t5Regular ${styles.empty}`}>없는 키예요. 목록에서 다시 골라 주세요.</p>
          )}
          {!picked && (
            <p className={`t5Regular ${styles.empty}`}>
              키를 고르면 쓸 수 있는 조회와 사용량을 볼 수 있어요.
            </p>
          )}
        </section>
      </div>
      {issued && <SecretDialog issued={issued} onClose={() => setIssued(undefined)} />}
    </main>
  );
}

/** 막힌 이유가 여럿이면 가장 센 것만 보여준다. */
export function StatusBadge({ apiKey, blocked }: { apiKey: ApiKey; blocked: boolean }) {
  const [label, tone] =
    blocked || apiKey.operatorStop
      ? (["운영자가 중지", "critical"] as const)
      : apiKey.schoolStop
        ? (["학교가 중지", "critical"] as const)
        : apiKey.request?.status === "PENDING"
          ? (["승인 대기", "informative"] as const)
          : (["사용 중", "positive"] as const);
  return (
    <Badge.Root variant="weak" size="large" tone={tone}>
      <Badge.Label>{label}</Badge.Label>
    </Badge.Root>
  );
}
