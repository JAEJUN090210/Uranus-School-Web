"use client";

import { Badge } from "@seed-design/react";
import { DAYS } from "@/shared/days";
import {
  changeOf,
  closedDay,
  covers,
  type Day,
  dateOf,
  emptyReason,
  type Lesson,
  longestPeriods,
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
    <Badge.Root variant="solid" size="medium" tone="neutral" className={own.badge}>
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

/** 월요일부터 금요일까지의 표. 오늘과, 교체, 대강, 보강으로 바뀐 수업을 표시한다. */
export function WeekTable(props: {
  week: Week;
  view: View;
  now: Date;
  markOf?: (day: Day, lesson: Lesson) => Mark | undefined;
  /** 수업이 없는 칸에 더할 표시. 이것이 있으면 그 날 수업이 모두 끝난 뒤의 교시도 칸으로 그린다. */
  emptyMarkOf?: (day: Day, period: number, startsAt: string) => Mark | undefined;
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
          const reason = emptyReason(day) ?? closedDay(day, view);
          if (reason) {
            return (
              <p
                key={day.date}
                className={`t4Regular muted ${own.reason}`}
                style={{
                  gridColumn: index + 2,
                  gridRow: `2 / span ${day.periods.length || periods.length}`,
                }}
              >
                {reason}
              </p>
            );
          }
          const vacant = vacancies(day, view);
          const filled = [...day.lessons, ...vacant.map(({ lesson }) => lesson)];
          return [
            ...(props.emptyMarkOf ? periods : day.periods)
              .map((_, order) => order + 1)
              .filter((period) => !filled.some((lesson) => covers(lesson, period)))
              .map((period) => {
                const mark = props.emptyMarkOf?.(day, period, periods[period - 1]?.startsAt ?? "");
                return (
                  <div
                    key={`${day.date}-${period}`}
                    className={`${styles.empty} ${own.cell}`}
                    style={{ gridColumn: index + 2, gridRow: period + 1 }}
                  >
                    {mark?.onPick && (
                      <button
                        type="button"
                        className={own.pick}
                        aria-label={`${DAYS[index]}요일 ${period}교시 ${mark.action}`}
                        onClick={mark.onPick}
                      />
                    )}
                    {mark?.note && (
                      <span className={`t2Bold muted ${own.waiting}`}>{mark.note}</span>
                    )}
                  </div>
                );
              }),
            ...vacant.map(({ lesson, title, note }) => {
              return (
                <div
                  key={`${day.date}-${lesson.period}-${lesson.id}-gone`}
                  className={`${styles.cell} ${own.cell} ${own.gone}`}
                  style={{
                    gridColumn: index + 2,
                    gridRow: `${lesson.period + 1} / span ${lesson.length}`,
                  }}
                  title={[title, note].filter(Boolean).join("\n")}
                >
                  <span className="t4Regular">{title}</span>
                  {note && <span className="t3Regular">{note}</span>}
                </div>
              );
            }),
            ...day.lessons.map((lesson) => {
              const change = changeOf(day, lesson, view);
              const { title, lines } = textOf(lesson, view);
              const mark = props.markOf?.(day, lesson);
              return (
                <article
                  key={`${day.date}-${lesson.period}-${lesson.id}`}
                  className={`${styles.cell} ${own.cell}`}
                  data-target={mark?.tone}
                  // 고르는 화면에서는 고를 수 있는지가 먼저이므로 표시만 붙인다.
                  data-changed={change && !mark?.tone ? "" : undefined}
                  data-picked={mark?.picked ? "" : undefined}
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
                  {(mark?.note || change?.note) && (
                    <span className={`t2Bold ${own.note}`}>
                      {[mark?.note, change?.note].filter(Boolean).join(" · ")}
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
