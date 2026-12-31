"use client";

import { ChipTabs } from "@seed-design/react";
import { useState } from "react";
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
import styles from "./DayList.module.css";
import { ChangeBadge, type Mark } from "./WeekTable";

/** 하루의 수업을 위에서 아래로 보여준다. 요일을 눌러 옮긴다. */
export function DayList(props: {
  week: Week;
  view: View;
  now: Date;
  /** 처음에 보여줄 날. 없으면 이번 주는 오늘, 다른 주는 월요일이다. */
  start?: string;
  markOf?: (day: Day, lesson: Lesson) => Mark | undefined;
  /** 수업이 없는 교시에 더할 표시. 이것이 있으면 그 날 수업이 모두 끝난 뒤의 교시도 보여준다. */
  emptyMarkOf?: (day: Day, period: number, startsAt: string) => Mark | undefined;
}) {
  const { week, view, now } = props;
  const today = dateOf(now);
  const [picked, setPicked] = useState(props.start);
  const day =
    week.days.find((item) => item.date === picked) ??
    week.days.find((item) => item.date === today) ??
    week.days[0];
  if (!day) return null;
  const weekday = DAYS[week.days.indexOf(day)];
  const reason = emptyReason(day);
  const empty = reason ? `${reason}.` : closedDay(day, view);
  const vacant = vacancies(day, view);
  // 이어서 하는 수업은 첫 교시에 한 번만 적는다.
  const periods = props.emptyMarkOf ? longestPeriods(week) : day.periods;
  const rows = periods.flatMap((times, index) => {
    const period = index + 1;
    const lesson = day.lessons.find((item) => covers(item, period));
    if (lesson && lesson.period !== period) return [];
    const length = lesson?.length ?? 1;
    return [
      {
        period,
        length,
        lesson,
        time: `${times.startsAt.slice(0, 5)} ~ ${periods[index + length - 1]?.endsAt.slice(0, 5)}`,
        startsAt: times.startsAt,
      },
    ];
  });
  return (
    <>
      <ChipTabs.Root
        value={day.date}
        onValueChange={setPicked}
        variant="neutralSolid"
        size="medium"
        contentLayout="fill"
      >
        <ChipTabs.List aria-label="요일" className={styles.days}>
          {week.days.map((item, index) => (
            <ChipTabs.Trigger
              key={item.date}
              value={item.date}
              aria-label={`${DAYS[index]}요일${item.date === today ? ", 오늘" : ""}`}
            >
              {DAYS[index]} {Number(item.date.slice(8))}
            </ChipTabs.Trigger>
          ))}
        </ChipTabs.List>
      </ChipTabs.Root>
      {empty ? (
        <p className={`t5Regular muted ${styles.empty}`}>{empty}</p>
      ) : (
        <ol className={styles.list}>
          {rows.map(({ period, length, lesson, time, startsAt }) => {
            const text = lesson && textOf(lesson, view);
            const change = lesson && changeOf(day, lesson, view);
            const gone = vacant.find((item) => covers(item.lesson, period));
            const mark = lesson
              ? props.markOf?.(day, lesson)
              : gone
                ? undefined
                : props.emptyMarkOf?.(day, period, startsAt);
            return (
              <li
                key={period}
                data-changed={change && !mark?.tone ? "" : undefined}
                data-target={mark?.tone}
                data-picked={mark?.picked ? "" : undefined}
              >
                {mark?.onPick && (
                  <button
                    type="button"
                    className={styles.pick}
                    aria-label={[`${weekday}요일 ${period}교시`, text?.title, mark.action]
                      .filter(Boolean)
                      .join(" ")}
                    aria-pressed={mark.picked}
                    onClick={mark.onPick}
                  />
                )}
                <span className={styles.time}>
                  <strong className="t4Bold">
                    {length > 1 ? `${period}~${period + length - 1}` : period}교시
                  </strong>
                  <span className="t3Regular muted">{time}</span>
                </span>
                <span className={styles.lesson}>
                  {text ? (
                    <>
                      <span className={styles.name}>
                        <strong className="t5Bold">{text.title}</strong>
                        {change && <ChangeBadge label={change.label} />}
                      </span>
                      <span className="t4Regular">{text.lines.join(" · ")}</span>
                      {change?.note && (
                        <span className={`t3Bold ${styles.note}`}>{change.note}</span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="t5Regular muted">수업 없음</span>
                      {gone && <GoneText vacancy={gone} />}
                    </>
                  )}
                  {mark?.note && <span className="t3Bold">{mark.note}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

/** 원래 있던 수업과 하지 않는 이유. 학생에게는 삭제한 수업을 더 적지 않는다. */
function GoneText({ vacancy }: { vacancy: ReturnType<typeof vacancies>[number] }) {
  const { lesson, title, note } = vacancy;
  if (lesson.closure && !lesson.closure.reason) return null;
  return (
    <span className="t3Regular muted">
      {lesson.closure ? `${title} · ${lesson.closure.reason}` : `${title} ${note}`}
    </span>
  );
}
