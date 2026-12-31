import { ActionButton } from "@seed-design/react";
import { Notice } from "@uranus/shared/components/Notice";
import { messageOf } from "@uranus/shared/errors";
import { useSearchParams } from "next/navigation";
import { navigate } from "@/shared/navigate";
import { useNarrow } from "@/shared/useNarrow";
import styles from "./Changes.module.css";
import { useDirectory } from "./data";
import { useIsAdmin } from "./me";
import { RequestDetail, StatusBadge } from "./RequestDetail";
import { type Item, useAllItems, useMyItems } from "./requests";
import screen from "./Screen.module.css";

const SECTIONS = {
  approving: { title: "승인할 요청", empty: "승인할 요청이 없어요." },
  received: { title: "받은 요청", empty: "받은 요청이 없어요." },
  sent: {
    title: "보낸 요청",
    empty: "내 시간표에서 수업이나 빈칸을 누르면 교체, 대강, 보강을 신청할 수 있어요.",
  },
  others: { title: "학교의 다른 요청", empty: "최근 4주 동안 다른 요청이 없어요." },
};

/** 교체, 대강, 보강의 요청. 관리자에게는 승인할 요청과 학교의 모든 요청도 보여준다. */
export function Requests() {
  const admin = useIsAdmin();
  const teacherId = useDirectory().data?.teacherId;
  const mine = useMyItems();
  const all = useAllItems();
  const narrow = useNarrow();
  const picked = useSearchParams().get("swap") ?? undefined;
  const pick = (id?: string) => navigate("/teacher", { menu: "swap", swap: id });

  const own = mine.data ?? [];
  const every = all.data ?? [];
  const selected = [...own, ...every].find((item) => item.id === picked);
  const error = mine.error ?? all.error;
  /** 좁은 화면에서는 목록과 내용을 번갈아 보여준다. */
  const reading = narrow && selected !== undefined;
  const loaded = mine.data && (!admin || all.data);

  const lists: [keyof typeof SECTIONS, Item[], boolean][] = [
    ["approving", every.filter((item) => item.status === "ADMIN_PENDING"), admin],
    // 수업을 맡지 않은 관리자는 자신의 요청이 없다.
    ["received", own.filter((item) => item.peer?.id === teacherId), Boolean(teacherId)],
    ["sent", own.filter((item) => item.requester.id === teacherId), Boolean(teacherId)],
    ["others", every.filter((item) => item.status !== "ADMIN_PENDING"), admin],
  ];

  return (
    <>
      <header className={screen.header}>
        <div className={screen.title}>
          <h1 className="screenTitle">교체·신청</h1>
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
                lists
                  .filter(([, , shown]) => shown)
                  .map(([name, items]) => (
                    <section key={name} className={screen.card} aria-label={SECTIONS[name].title}>
                      <h2 className="t6Bold">{SECTIONS[name].title}</h2>
                      {items.length === 0 ? (
                        <p className="t4Regular muted">{SECTIONS[name].empty}</p>
                      ) : (
                        <Items items={items} picked={picked} onPick={pick} />
                      )}
                    </section>
                  ))}
            </div>
          )}
          {(!narrow || reading) && (
            <section className={screen.card} aria-label="요청 내용">
              {selected ? (
                <RequestDetail
                  key={selected.id}
                  item={selected}
                  teacherId={teacherId}
                  admin={admin}
                />
              ) : (
                <>
                  <h2 className="t6Bold">요청 내용</h2>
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

interface ItemsProps {
  items: Item[];
  picked: string | undefined;
  onPick: (id: string) => void;
}

function Items(props: ItemsProps) {
  const narrow = useNarrow();
  if (!narrow) return <RequestTable {...props} />;
  return (
    <ul className={styles.requests}>
      {props.items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => props.onPick(item.id)}>
            <span className={styles.kind}>
              <span className="t4Bold">{item.kind}</span>
              <StatusBadge status={item.status} />
            </span>
            <span className={styles.side}>
              <SideText name={item.requester.name} {...item.mine} />
            </span>
            {item.peer && (
              <span className={styles.side}>
                <SideText name={item.peer.name} {...item.theirs} />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

function RequestTable(props: ItemsProps) {
  return (
    <table className={`${screen.table} ${styles.kinds}`}>
      <thead>
        <tr>
          {["종류", "요청한 교사", "상대 교사", "학급", "상태"].map((header) => (
            <th key={header} scope="col" className="t3Medium">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.items.map((item) => (
          <tr key={item.id} data-selected={item.id === props.picked ? "" : undefined}>
            <td className="t4Regular">{item.kind}</td>
            <th scope="row">
              <button
                type="button"
                className={`${screen.pick} ${styles.side}`}
                onClick={() => props.onPick(item.id)}
              >
                <SideText name={item.requester.name} {...item.mine} />
              </button>
            </th>
            <td className={styles.side}>
              {item.peer && <SideText name={item.peer.name} {...item.theirs} />}
            </td>
            <td className="t4Regular">{item.classes}</td>
            <td>
              <StatusBadge status={item.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SideText(props: { name: string; lesson?: string; place?: string }) {
  return (
    <>
      <span className="t4Bold">{[props.name, props.lesson].filter(Boolean).join(" ")}</span>
      {props.place && <span className="t3Regular muted">{props.place}</span>}
    </>
  );
}
