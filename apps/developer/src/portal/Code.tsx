"use client";

import { ActionButton } from "@seed-design/react";
import { useToast } from "@uranus/shared/components/Toast";
import styles from "./Code.module.css";

/** 길면 줄을 바꾸고, 많으면 안에서 스크롤하는 코드. */
export function Code(props: { label: string; children: string; copy?: boolean }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.children);
      toast("복사했어요");
    } catch {
      toast("복사하지 못했어요. 직접 골라 복사해 주세요.", "critical");
    }
  };
  return (
    <figure className={styles.box} aria-label={props.label}>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: 키보드로도 스크롤할 수 있게 한다. */}
      <pre className={styles.code} tabIndex={0}>
        <code>{props.children}</code>
      </pre>
      {props.copy && (
        <ActionButton
          className={styles.copy}
          variant="neutralWeak"
          size="xsmall"
          aria-label={`${props.label} 복사하기`}
          onClick={copy}
        >
          복사
        </ActionButton>
      )}
    </figure>
  );
}
