"use client";

import { ActionButton } from "@seed-design/react";
import { Account } from "@uranus/shared/components/Account";
import { useRouter, useSearchParams } from "next/navigation";
import { Developers } from "./Developers";
import type { Me } from "./data";
import { Login } from "./Login";
import styles from "./Operator.module.css";
import { Schools } from "./Schools";

/** 서비스 운영자의 화면. 학교를 등록하고, 외부 개발자와 API 키를 관리한다. */
export const OperatorApp = () => (
  <Account<Me> base="/operator" login={(props) => <Login {...props} />}>
    {(me, leave) => <Operator me={me} onLogout={leave} />}
  </Account>
);

const MENUS = [
  ["schools", "학교", "/operator"],
  ["developers", "개발자", "/operator?menu=developers"],
] as const;

function Operator({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const router = useRouter();
  const menu = useSearchParams().get("menu") === "developers" ? "developers" : "schools";
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <strong className="t7Bold">Uranus School</strong>
          <span className="t4Regular muted">{me.name}</span>
        </div>
        <nav className={styles.menus} aria-label="주 메뉴">
          {MENUS.map(([id, label, url]) => (
            <button
              key={id}
              type="button"
              className={menu === id ? "t5Bold" : "t5Regular"}
              aria-current={menu === id ? "page" : undefined}
              onClick={() => router.push(url, { scroll: false })}
            >
              {label}
            </button>
          ))}
        </nav>
        <ActionButton variant="neutralWeak" size="small" onClick={onLogout}>
          로그아웃
        </ActionButton>
      </header>
      {menu === "schools" ? <Schools /> : <Developers />}
    </div>
  );
}
