import {
  IconArrowRightArrowLeftLine,
  IconBuilding2Line,
  IconCalendarLine,
  IconKeyholeShieldLine,
  IconMegaphoneLine,
} from "@karrotmarket/react-monochrome-icon";
import { ActionButton } from "@seed-design/react";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { useMe } from "./me";
import styles from "./Shell.module.css";
import { useGuard } from "./UnsavedGuard";

export type Menu = "mine" | "school" | "swap" | "notice" | "api";

const MENUS = {
  mine: ["내 시간표", IconCalendarLine],
  school: ["학교 시간표", IconBuilding2Line],
  swap: ["교체·신청", IconArrowRightArrowLeftLine],
  notice: ["공지", IconMegaphoneLine],
  api: ["API 승인", IconKeyholeShieldLine],
} as const;

/** 메뉴와 화면으로 나눈 틀. 넓은 화면에서는 메뉴가 왼쪽에, 휴대폰에서는 아래에 있다. */
export function Shell(props: {
  menus: Menu[];
  current: Menu;
  /** 메뉴 이름 옆에 적을 수와 그 뜻. */
  counts: Partial<Record<Menu, [number, string]>>;
  /** 저장하지 않은 내용이 있으면 먼저 물은 뒤 부른다. */
  onOpen: (menu: Menu) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const me = useMe();
  const { leave } = useGuard();
  // 휴대폰에서는 화면 전체를 스크롤하므로, 다른 화면으로 옮기면 맨 위부터 보여준다.
  const main = useRef<HTMLElement>(null);
  const place = useSearchParams().toString();
  // biome-ignore lint/correctness/useExhaustiveDependencies: 주소가 바뀔 때마다 실행한다.
  useEffect(() => {
    main.current?.scrollTo(0, 0);
  }, [place]);
  return (
    <div className={styles.layout}>
      <div className={styles.brand}>
        <strong className="t7Bold">Uranus School</strong>
        <span className="t3Regular muted">{me.school.name}</span>
      </div>
      <nav className={styles.menus} aria-label="주 메뉴">
        {props.menus.map((menu) => {
          const [label, Icon] = MENUS[menu];
          const [count, unit] = props.counts[menu] ?? [0, ""];
          const current = menu === props.current;
          return (
            <button
              key={menu}
              type="button"
              className={`${current ? "t5Bold" : "t5Regular"} ${styles.item}`}
              aria-current={current ? "page" : undefined}
              aria-label={count ? `${label} ${unit} ${count}건` : undefined}
              onClick={() => leave(() => props.onOpen(menu))}
            >
              <Icon className={styles.icon} aria-hidden="true" />
              {label}
              {count ? <span className={`t3Bold ${styles.count}`}>{count}</span> : null}
            </button>
          );
        })}
      </nav>
      <div className={styles.account}>
        <span>
          <strong className="t4Bold">{me.name}</strong>
          <span className="t3Regular muted">
            {me.role === "SCHOOL_ADMIN" ? "학교 관리자" : "교사"}
          </span>
        </span>
        <ActionButton variant="neutralWeak" size="small" onClick={() => leave(props.onLogout)}>
          로그아웃
        </ActionButton>
      </div>
      <main ref={main} className={styles.main}>
        {props.children}
      </main>
    </div>
  );
}
