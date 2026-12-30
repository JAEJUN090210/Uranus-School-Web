"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { PAPERS, type Paper as PaperSize } from "@/shared/paper";
import styles from "./Paper.module.css";

/** 인쇄할 종이. 화면에는 보이지 않고, 인쇄할 때는 이것만 남는다. */
export function Paper({ paper, children }: { paper: PaperSize; children: ReactNode }) {
  const { width, height } = PAPERS[paper];
  return createPortal(
    <div data-print="" className={styles.paper} aria-hidden="true">
      <style>{`@page { size: ${width}mm ${height}mm; margin: 0; }`}</style>
      {children}
    </div>,
    document.body,
  );
}

/** 인쇄 창을 연다. name은 PDF로 저장할 때 파일 이름이 된다. */
export function printPaper(name: string) {
  const title = document.title;
  document.title = name;
  window.addEventListener(
    "afterprint",
    () => {
      document.title = title;
    },
    { once: true },
  );
  window.print();
}
