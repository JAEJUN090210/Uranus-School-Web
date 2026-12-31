import type { ApiKey } from "@uranus/shared/apiKeys";
import { Notice } from "@uranus/shared/components/Notice";
import { useState } from "react";
import { type Day, messageOf, useUsage } from "@/portal/data";
import styles from "./Usage.module.css";

const PER_DAY = 10_000;

const count = (calls: number) => `${calls.toLocaleString("ko-KR")}번`;
const short = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;

/** 오늘까지 30일의 호출 수. */
export function Usage({ apiKey }: { apiKey: ApiKey }) {
  const usage = useUsage(apiKey.id);
  return (
    <div className={styles.usage}>
      <h3 className="t6Bold">사용량</h3>
      <dl className={styles.totals}>
        <div>
          <dt className="t4Regular muted">오늘</dt>
          <dd>
            <strong className="t8Bold">{count(apiKey.calls.today)}</strong>{" "}
            <span className="t4Regular muted">/ {count(PER_DAY)}</span>
          </dd>
        </div>
        <div>
          <dt className="t4Regular muted">최근 30일</dt>
          <dd>
            <strong className="t8Bold">{count(apiKey.calls.recent)}</strong>
          </dd>
        </div>
      </dl>
      {usage.error ? <Notice tone="critical">{messageOf(usage.error)}</Notice> : null}
      {usage.data && apiKey.calls.recent > 0 && <Chart days={usage.data} />}
    </div>
  );
}

/** 막대에 올리면 그날의 수를 보여준다. 키보드와 화면 읽기 프로그램은 아래 표로 본다. */
function Chart({ days }: { days: Day[] }) {
  const [picked, setPicked] = useState<number>();
  const max = Math.max(...days.map((item) => item.calls), 1);
  const shown = picked === undefined ? undefined : days[picked];
  return (
    <figure className={styles.chart}>
      <figcaption className="t3Regular muted" aria-hidden="true">
        {shown ? `${short(shown.date)} ${count(shown.calls)}` : `가장 많은 날 ${count(max)}`}
      </figcaption>
      <div
        className={styles.plot}
        role="img"
        aria-label={`최근 30일의 하루 호출 수. 가장 많은 날 ${count(max)}`}
        onMouseLeave={() => setPicked(undefined)}
      >
        {days.map((item, index) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: 같은 값을 표로도 볼 수 있다.
          <span
            key={item.date}
            data-picked={index === picked ? "" : undefined}
            onMouseEnter={() => setPicked(index)}
          >
            <i style={{ height: `${(item.calls / max) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className={`t2Regular muted ${styles.axis}`} aria-hidden="true">
        <span>{short(days[0]?.date ?? "")}</span>
        <span>오늘</span>
      </div>
      <details className={styles.table}>
        <summary className="t3Medium muted">표로 보기</summary>
        <table className="t3Regular">
          <thead>
            <tr>
              <th scope="col">날짜</th>
              <th scope="col">호출 수</th>
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map((item) => (
              <tr key={item.date}>
                <td>{short(item.date)}</td>
                <td>{count(item.calls)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
