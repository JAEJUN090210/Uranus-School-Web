import { ActionButton } from "@seed-design/react";
import { Notice } from "@uranus/shared/components/Notice";
import { messageOf } from "@uranus/shared/errors";
import { useSearchParams } from "next/navigation";
import { placeOf } from "@/shared/labels";
import { navigate } from "@/shared/navigate";
import { useNarrow } from "@/shared/useNarrow";
import styles from "./Changes.module.css";
import { type Side, useDirectory } from "./data";
import { useIsAdmin } from "./me";
import screen from "./Screen.module.css";
import { StatusBadge, SwapDetail } from "./SwapDetail";
import { type Swap, useAllSwaps, useMySwaps } from "./swaps";

/** 받은 요청과 보낸 요청. 관리자에게는 승인할 요청과 학교의 모든 교체도 보여준다. */
export function Swaps() {
  const admin = useIsAdmin();
  const teacherId = useDirectory().data?.teacherId;
  const mine = useMySwaps();
  const all = useAllSwaps();
  const narrow = useNarrow();
  const picked = useSearchParams().get("swap") ?? undefined;
  const pick = (id?: string) => navigate("/teacher", { menu: "swap", swap: id });

  const own = mine.data ?? [];
  const every = all.data ?? [];
  const selected = [...own, ...every].find((swap) => swap.id === picked);
  const error = mine.error ?? all.error;
  /** 좁은 화면에서는 목록과 내용을 번갈아 보여준다. */
  const reading = narrow && selected !== undefined;
  const loaded = mine.data && (!admin || all.data);

  const sections: [string, string, Swap[]][] = [
    ...(admin
      ? [
          [
            "승인할 요청",
            "승인할 요청이 없어요.",
            every.filter((swap) => swap.status === "ADMIN_PENDING"),
          ] as [string, string, Swap[]],
        ]
      : []),
    // 수업을 맡지 않은 관리자는 자신의 요청이 없다.
    ...(teacherId
      ? ([
          [
            "받은 요청",
            "받은 요청이 없어요.",
            own.filter((swap) => swap.peer.teacher.id === teacherId),
          ],
          [
            "보낸 요청",
            "내 시간표에서 수업을 누르면 교체를 요청할 수 있어요.",
            own.filter((swap) => swap.requester.teacher.id === teacherId),
          ],
        ] as [string, string, Swap[]][])
      : []),
    ...(admin
      ? [
          [
            "학교의 다른 교체",
            "최근 4주 동안 교체가 없어요.",
            every.filter((swap) => swap.status !== "ADMIN_PENDING"),
          ] as [string, string, Swap[]],
        ]
      : []),
  ];

  return (
    <>
      <header className={screen.header}>
        <div className={screen.title}>
          <h1 className="screenTitle">수업 교체</h1>
          {reading && (
            <ActionButton variant="neutralWeak" size="medium" onClick={() => pick()}>
              목록으로
            </ActionButton>
          )}
        </div>
      </header>
      <div className={screen.content}>
        {error ? <Notice tone="critical">{messageOf(error)}</Notice> : null}
        <div className={screen.layout}>
          {!reading && (
            <div className={styles.lists}>
              {loaded &&
                sections.map(([title, empty, items]) => (
                  <section key={title} className={screen.card} aria-label={title}>
                    <h2 className="t6Bold">{title}</h2>
                    {items.length === 0 ? (
                      <p className="t4Regular muted">{empty}</p>
                    ) : (
                      <Requests items={items} picked={picked} onPick={pick} />
                    )}
                  </section>
                ))}
            </div>
          )}
          {(!narrow || reading) && (
            <section className={screen.card} aria-label="교체 내용">
              {selected ? (
                <SwapDetail key={selected.id} swap={selected} teacherId={teacherId} admin={admin} />
              ) : (
                <>
                  <h2 className="t6Bold">교체 내용</h2>
                  <p className="t4Regular muted">왼쪽에서 요청을 고르면 내용을 볼 수 있어요.</p>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

interface RequestsProps {
  items: Swap[];
  picked: string | undefined;
  onPick: (id: string) => void;
}

function Requests(props: RequestsProps) {
  const narrow = useNarrow();
  if (!narrow) return <RequestTable {...props} />;
  return (
    <ul className={styles.requests}>
      {props.items.map((swap) => (
        <li key={swap.id}>
          <button type="button" onClick={() => props.onPick(swap.id)}>
            <StatusBadge status={swap.status} />
            <span className={styles.side}>
              <SideText side={swap.requester} />
            </span>
            <span className={styles.side}>
              <SideText side={swap.peer} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function RequestTable(props: RequestsProps) {
  return (
    <table className={screen.table}>
      <thead>
        <tr>
          {["요청한 교사", "상대 교사", "학급", "상태"].map((header) => (
            <th key={header} scope="col" className="t3Medium">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.items.map((swap) => (
          <tr key={swap.id} data-selected={swap.id === props.picked ? "" : undefined}>
            <th scope="row">
              <button
                type="button"
                className={`${screen.pick} ${styles.side}`}
                onClick={() => props.onPick(swap.id)}
              >
                <SideText side={swap.requester} />
              </button>
            </th>
            <td className={styles.side}>
              <SideText side={swap.peer} />
            </td>
            <td className="t4Regular">{swap.requester.classes.join(", ")}</td>
            <td>
              <StatusBadge status={swap.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SideText({ side }: { side: Side }) {
  return (
    <>
      <span className="t4Bold">
        {side.teacher.name} {side.lesson}
      </span>
      <span className="t3Regular muted">{placeOf(side)}</span>
    </>
  );
}
