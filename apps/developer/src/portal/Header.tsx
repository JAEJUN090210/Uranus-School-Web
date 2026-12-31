"use client";

import { ActionButton } from "@seed-design/react";
import { useQueryClient } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { KEYS, ME, useMe } from "./data";
import styles from "./Header.module.css";

const MENUS = [
  ["/docs", "문서"],
  ["/try", "시험해 보기"],
  ["/keys", "내 키"],
] as const;

export function Header() {
  const path = usePathname();
  const me = useMe();
  const queries = useQueryClient();
  const [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    await request("POST", "/developer/logout").catch(() => {});
    queries.setQueryData(ME, null);
    queries.removeQueries({ queryKey: KEYS });
    setLeaving(false);
  };
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.brand}>
        <strong className="t5Bold">Uranus School</strong>
        <span className="t5Medium">개발자</span>
      </Link>
      <nav className={styles.menus} aria-label="주 메뉴">
        {MENUS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className={path === href ? "t4Bold" : "t4Medium"}
            aria-current={path === href ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className={styles.account}>
        {me.data && (
          <>
            <span className="t4Medium">{me.data.name}</span>
            <ActionButton variant="neutralWeak" size="small" loading={leaving} onClick={leave}>
              로그아웃
            </ActionButton>
          </>
        )}
        {me.data === null && path !== "/keys" && (
          <ActionButton asChild variant="neutralWeak" size="small">
            <a href="/api/auth/login">로그인</a>
          </ActionButton>
        )}
      </div>
    </header>
  );
}
