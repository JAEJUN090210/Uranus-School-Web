"use client";

import { Badge } from "@seed-design/react";
import { DAYS } from "@/shared/days";
import {
  changeOf,
  covers,
  type Day,
  dateOf,
  emptyReason,
  type Lesson,
  longestPeriods,
  periodNow,
  textOf,
  type View,
  vacancies,
  type Week,
} from "@/shared/week";
import styles from "./grid.module.css";
import own from "./WeekTable.module.css";

/** 이 날만 바뀐 수업이라는 표시. */
export function ChangeBadge({ label }: { label: string }) {
  return (
    <Badge.Root variant="solid" size="medium" tone="neutral">
      <Badge.Label>{label}</Badge.Label>
    </Badge.Root>
  );
}

/** 칸에 더할 표시와 눌렀을 때 할 일. */
export interface Mark {
  /** good은 고를 수 있는 칸, none은 고를 수 없어 흐린 칸이다. */
  tone?: "good" | "none";
  note?: string;
  picked?: boolean;
  onPick?: () => void;
  /** 버튼이 하는 일. 예: "교체 요청하기" */
  action?: string;
}

/** 월요일부터 금요일까지의 표. 오늘과 진행 중인 교시를 표시한다. */
export function WeekTable(props: {
  week: Week;
  view: View;
  now: Date;
  markOf?: (day: Day, lesson: Lesson) => Mark | undefined;
}) {
  const { week, view, now } = props;
  const periods = longestPeriods(week);
  const today = dateOf(now);
  return (
    <div className={styles.scroll}>
      <div
        className={styles.grid}
        style={{ gridTemplateRows: `36px repeat(${Math.max(1, periods.length)}, 76px)` }}
      >
        {week.days.map((day, index) => (
          <div
            key={day.date}
            className={`${styles.day} ${own.day}`}
            data-today={day.date === today ? "" : undefined}
            style={{ gridColumn: index + 2 }}
          >
            <span>
              <strong className="t4Bold">{DAYS[index]}</strong>{" "}
              <span className="t4Regular">{Number(day.date.slice(8))}일</span>
              {day.date === today && <span className="t4Bold"> 오늘</span>}
            </span>
          </div>
        ))}
        {periods.map((period, index) => (
          <div key={period.startsAt} className={styles.period} style={{ gridRow: index + 2 }}>
            <span className="t4Bold">{index + 1}</span>
            <span className="t2Regular muted">{period.startsAt.slice(0, 5)}</span>
          </div>
        ))}
        {week.days.map((day, index) => {
          const reason = emptyReason(day);
          if (reason) {
            return (
              <p
                key={day.date}
                className={`t4Regular muted ${own.reason}`}
                style={{ gridColumn: index + 2, gridRow: `2 / span ${periods.length}` }}
              >
                {reason}
              </p>
            );
          }
          const current = periodNow(day, now);
          const vacant = vacancies(day, view);
          const filled = [...day.lessons, ...vacant.map(({ lesson }) => lesson)];
          return [
            ...day.periods
              .map((_, order) => order + 1)
              .filter((period) => !filled.some((lesson) => covers(lesson, period)))
              .map((period) => (
                <div
                  key={`${day.date}-${period}`}
                  className={`${styles.empty} ${own.cell}`}
                  data-now={period === current ? "" : undefined}
                  style={{ gridColumn: index + 2, gridRow: period + 1 }}
                >
                  {period === current && <span className="t2Bold">지금 · 수업 없음</span>}
                </div>
              )),
            ...vacant.map(({ lesson, title, note }) => {
              const active = current !== undefined && covers(lesson, current);
              return (
                <div
                  key={`${day.date}-${lesson.id}-gone`}
                  className={`${styles.cell} ${own.cell} ${own.gone}`}
                  data-now={active ? "" : undefined}
                  style={{
                    gridColumn: index + 2,
                    gridRow: `${lesson.period + 1} / span ${lesson.length}`,
                  }}
                  title={`${title}\n${note}`}
                >
                  <span className="t4Regular">{title}</span>
                  <span className="t3Regular">{note}</span>
                  {active && <span className="t2Bold">지금 · 수업 없음</span>}
                </div>
              );
            }),
            ...day.lessons.map((lesson) => {
              const change = changeOf(day, lesson, view);
              const { title, lines } = textOf(lesson, view);
              const mark = props.markOf?.(day, lesson);
              const active = current !== undefined && covers(lesson, current);
              return (
                <article
                  key={`${day.date}-${lesson.id}-${lesson.movedFrom?.date ?? ""}`}
                  className={`${styles.cell} ${own.cell}`}
                  data-target={mark?.tone}
                  data-picked={mark?.picked ? "" : undefined}
                  data-now={active ? "" : undefined}
                  style={{
                    gridColumn: index + 2,
                    gridRow: `${lesson.period + 1} / span ${lesson.length}`,
                  }}
                  aria-label={[
                    `${DAYS[index]}요일 ${lesson.period}교시 ${title}`,
                    ...lines,
                    change?.label,
                    change?.note,
                    mark?.note,
                    active && "지금",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  title={[title, ...lines, change?.label, change?.note, mark?.note]
                    .filter(Boolean)
                    .join("\n")}
                >
                  {mark?.onPick && (
                    <button
                      type="button"
                      className={own.pick}
                      aria-label={`${DAYS[index]}요일 ${lesson.period}교시 ${title} ${mark.action}`}
                      aria-pressed={mark.picked}
                      onClick={mark.onPick}
                    />
                  )}
                  <div className={styles.name}>
                    <span className="t5Bold">{title}</span>
                    {change && <ChangeBadge label={change.label} />}
                  </div>
                  <span className="t3Regular">{lines.join(" · ")}</span>
                  {(active || mark?.note || change?.note) && (
                    <span className="t2Bold">
                      {[active && "지금", mark?.note, change?.note].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </article>
              );
            }),
          ];
        })}
      </div>
    </div>
  );
}
