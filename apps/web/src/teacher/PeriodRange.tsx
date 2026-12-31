import { SelectField } from "@uranus/shared/components/SelectField";
import styles from "./Changes.module.css";

export interface Range {
  /** 아직 고르지 않았으면 0이다. */
  first: number;
  last: number;
}

export const NO_RANGE: Range = { first: 0, last: 0 };

/** 시작하는 교시와 끝나는 교시를 고른다. 고를 수 없는 교시에는 이유를 적는다. */
export function PeriodRange(props: {
  value: Range;
  periods: unknown[];
  /** 그 교시를 고를 수 없는 이유. */
  problemOf?: (period: number) => string | undefined;
  onValueChange: (range: Range) => void;
}) {
  const { value, periods, problemOf } = props;
  const all = periods.map((_, index) => ({
    period: index + 1,
    problem: problemOf?.(index + 1),
  }));
  // 이어서 하는 교시는 중간에 막힌 곳이 없어야 한다.
  const blocked = all.find(({ period, problem }) => period > value.first && problem)?.period;
  const following = all.filter(
    ({ period }) => period >= value.first && (blocked === undefined || period < blocked),
  );
  return (
    <div className={styles.range}>
      <SelectField
        label="시작 교시"
        value={value.first ? String(value.first) : ""}
        options={[
          ...(value.first ? [] : [{ value: "", label: "골라 주세요" }]),
          ...all.map(({ period, problem }) => ({
            value: String(period),
            label: [`${period}교시`, problem].filter(Boolean).join(" "),
            disabled: problem !== undefined,
          })),
        ]}
        onValueChange={(first) =>
          props.onValueChange({ first: Number(first), last: Number(first) })
        }
      />
      <SelectField
        label="끝 교시"
        value={value.last ? String(value.last) : ""}
        options={
          value.first
            ? following.map(({ period }) => ({ value: String(period), label: `${period}교시` }))
            : [{ value: "", label: "골라 주세요" }]
        }
        onValueChange={(last) => props.onValueChange({ ...value, last: Number(last) })}
      />
    </div>
  );
}
