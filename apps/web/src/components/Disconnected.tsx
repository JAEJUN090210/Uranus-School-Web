"use client";

import { ActionButton } from "@seed-design/react";
import { Notice } from "@uranus/shared/components/Notice";
import { useEffect, useRef, useState } from "react";
import { receivedAt } from "@/shared/week";
import styles from "./Disconnected.module.css";

const RETRY_EVERY = 30 * 1000;

/** 연결이 끊겼다고 알리고, 저절로 다시 연결해 본다. */
export function Disconnected(props: {
  /** 보여주는 것. */
  what?: "시간표" | "공지";
  /** 보여주는 것을 받은 시각. 받아 둔 것이 없으면 undefined이다. */
  at: number | undefined;
  now: Date;
  retry: () => Promise<unknown>;
}) {
  const [trying, setTrying] = useState(false);
  const mounted = useRef(true);
  const attempt = useRef(props.retry);
  attempt.current = props.retry;
  useEffect(() => {
    mounted.current = true;
    const timer = setInterval(() => attempt.current(), RETRY_EVERY);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, []);
  const retry = async () => {
    setTrying(true);
    await props.retry();
    if (mounted.current) setTrying(false);
  };
  return (
    <div className={styles.disconnected}>
      <Notice tone="warning">
        {props.at === undefined
          ? "연결이 끊겼어요. 연결되면 저절로 다시 불러와요."
          : `연결이 끊겨서 ${receivedAt(props.at, props.now)}에 받은 ${props.what ?? "시간표"}를 보여 드려요. 그사이 바뀌었을 수 있어요.`}
      </Notice>
      <ActionButton variant="neutralSolid" size="medium" loading={trying} onClick={retry}>
        다시 연결하기
      </ActionButton>
    </div>
  );
}
