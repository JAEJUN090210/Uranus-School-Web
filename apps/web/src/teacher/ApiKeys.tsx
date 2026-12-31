import { ActionButton } from "@seed-design/react";
import { type ApiKey, permissionName } from "@uranus/shared/apiKeys";
import { Notice } from "@uranus/shared/components/Notice";
import { messageOf } from "@uranus/shared/errors";
import { useSearchParams } from "next/navigation";
import { ApiKeyStatus } from "@/components/ApiKeyStatus";
import { navigate } from "@/shared/navigate";
import { useNarrow } from "@/shared/useNarrow";
import { ApiKeyDetail } from "./ApiKeyDetail";
import styles from "./Changes.module.css";
import { isPending, useApiKeys } from "./keyRequests";
import screen from "./Screen.module.css";

/** 관리자: 외부 개발자가 우리 학교의 자료를 조회하겠다고 신청한 키. */
export function ApiKeys() {
  const keys = useApiKeys();
  const narrow = useNarrow();
  const picked = useSearchParams().get("key") ?? undefined;
  const pick = (id?: string) => navigate("/teacher", { menu: "api", key: id });
  const selected = keys.data?.find((key) => key.id === picked);
  /** 좁은 화면에서는 목록과 내용을 번갈아 보여준다. */
  const reading = narrow && selected !== undefined;
  const sections: [string, string, ApiKey[]][] = [
    ["승인할 신청", "승인할 신청이 없어요.", keys.data?.filter(isPending) ?? []],
    [
      "처리한 신청",
      "아직 처리한 신청이 없어요.",
      keys.data?.filter((key) => !isPending(key)) ?? [],
    ],
  ];
  return (
    <>
      <header className={screen.header}>
        <div className={screen.title}>
          <h1 className="screenTitle">API 승인</h1>
          {reading && (
            <ActionButton variant="neutralWeak" size="medium" onClick={() => pick()}>
              목록으로
            </ActionButton>
          )}
        </div>
      </header>
      <div className={screen.content}>
        {keys.error ? <Notice tone="critical">{messageOf(keys.error)}</Notice> : null}
        <div className={screen.layout}>
          {!reading && (
            <div className={styles.lists}>
              {keys.data &&
                sections.map(([title, empty, items]) => (
                  <section key={title} className={screen.card} aria-label={title}>
                    <h2 className="t6Bold">{title}</h2>
                    {items.length === 0 ? (
                      <p className="t4Regular muted">{empty}</p>
                    ) : (
                      <KeyList items={items} picked={picked} onPick={pick} />
                    )}
                  </section>
                ))}
            </div>
          )}
          {(!narrow || reading) && (
            <section className={screen.card} aria-label="신청 내용">
              {selected ? (
                <ApiKeyDetail key={selected.id} apiKey={selected} />
              ) : (
                <>
                  <h2 className="t6Bold">신청 내용</h2>
                  <p className="t4Regular muted">왼쪽에서 신청을 고르면 내용을 볼 수 있어요.</p>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

interface ListProps {
  items: ApiKey[];
  picked: string | undefined;
  onPick: (id: string) => void;
}

/** 승인할 신청이면 신청한 조회를, 아니면 쓸 수 있는 조회를 적는다. */
const viewsOf = (key: ApiKey) =>
  ((isPending(key) ? key.request?.permissions : key.permissions) ?? [])
    .map(permissionName)
    .join(", ") || "없음";

function KeyList(props: ListProps) {
  const narrow = useNarrow();
  if (!narrow) return <KeyTable {...props} />;
  return (
    <ul className={styles.requests}>
      {props.items.map((key) => (
        <li key={key.id}>
          <button type="button" onClick={() => props.onPick(key.id)}>
            <ApiKeyStatus apiKey={key} />
            <span className={styles.side}>
              <KeyName apiKey={key} />
            </span>
            <span className="t4Regular">{viewsOf(key)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function KeyTable(props: ListProps) {
  return (
    <table className={screen.table}>
      <thead>
        <tr>
          {["이름", "조회", "상태"].map((header) => (
            <th key={header} scope="col" className="t3Medium">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.items.map((key) => (
          <tr key={key.id} data-selected={key.id === props.picked ? "" : undefined}>
            <th scope="row">
              <button
                type="button"
                className={`${screen.pick} ${styles.side}`}
                onClick={() => props.onPick(key.id)}
              >
                <KeyName apiKey={key} />
              </button>
            </th>
            <td className={`t4Regular ${styles.long}`}>{viewsOf(key)}</td>
            <td>
              <ApiKeyStatus apiKey={key} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function KeyName({ apiKey }: { apiKey: ApiKey }) {
  return (
    <>
      <span className="t4Bold">{apiKey.name}</span>
      <span className="t3Regular muted">{apiKey.developer.name}</span>
    </>
  );
}
