"use client";

import type { FormEvent, ReactNode } from "react";
import styles from "./Entrance.module.css";

const PATTERN = ["02120", "21202", "12021", "20212", "01220", "22102", "10-12"];
const TARGET = "3-3";

interface Props {
  title: string;
  description: string;
  onSubmit: () => void;
  /** 오른쪽 위에 놓을 다른 화면의 링크. */
  corner?: ReactNode;
  children: ReactNode;
}

/** 로그인 전에 보는 화면의 틀. 왼쪽 그림은 시간표에서 수업을 옮기는 모습이다. */
export function Entrance({ title, description, onSubmit, corner, children }: Props) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <div className={styles.layout}>
      <div className={styles.picture} aria-hidden="true">
        <div className={styles.grid}>
          {PATTERN.flatMap((row, y) =>
            [...row].map((tone, x) => {
              const place = `${y}-${x}`;
              return (
                <span
                  key={place}
                  className={styles.cell}
                  data-tone={place === TARGET ? "target" : tone}
                />
              );
            }),
          )}
          <span className={styles.moving} />
        </div>
      </div>
      <main className={styles.main}>
        {corner && <div className={`t4Medium ${styles.corner}`}>{corner}</div>}
        <form className={styles.form} onSubmit={submit} noValidate>
          <header className={styles.header}>
            <strong className={`t7Bold ${styles.brand}`}>Uranus School</strong>
            <h1 className="screenTitle">{title}</h1>
            <p className="articleBody">{description}</p>
          </header>
          {children}
        </form>
      </main>
    </div>
  );
}
