import { ChipTabs } from "@seed-design/react";
import { useState } from "react";
import { ChangeBadge } from "@/components/WeekTable";
import { DAYS } from "@/shared/days";
import {
  changeOf,
  covers,
  dateOf,
  emptyReason,
  periodNow,
  textOf,
  vacancies,
  type Week,
} from "@/shared/week";
import styles from "./DayList.module.css";

/** 하루의 수업을 위에서 아래로 보여준다. 요일을 눌러 옮긴다. */
export function DayList({ week, now }: { week: Week; now: Date }) {
  const today = dateOf(now);
  const [picked, setPicked] = useState<string>();
  // 이번 주면 오늘부터, 다른 주면 월요일부터 보여준다.
  const day =
    week.days.find((item) => item.date === picked) ??
    week.days.find((item) => item.date === today) ??
    week.days[0];
  if (!day) return null;
  const reason = emptyReason(day);
  const current = periodNow(day, now);
  const vacant = vacancies(day, "class");
  // 이어서 하는 수업은 첫 교시에 한 번만 적는다.
  const rows = day.periods.flatMap((times, index) => {
    const period = index + 1;
    const lesson = day.lessons.find((item) => covers(item, period));
    if (lesson && lesson.period !== period) return [];
    const length = lesson?.length ?? 1;
    return [
      {
        period,
        length,
        lesson,
        time: `${times.startsAt.slice(0, 5)} ~ ${day.periods[index + length - 1]?.endsAt.slice(0, 5)}`,
        active: current !== undefined && period <= current && current < period + length,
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
      {reason ? (
        <p className={`t5Regular muted ${styles.empty}`}>{reason}.</p>
      ) : (
        <ol className={styles.list}>
          {rows.map(({ period, length, lesson, time, active }) => {
            const text = lesson && textOf(lesson, "class");
            const change = lesson && changeOf(day, lesson, "class");
            const gone = vacant.find((item) => covers(item.lesson, period));
            return (
              <li key={period} data-now={active ? "" : undefined}>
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
                      {change?.note && <span className="t3Regular muted">{change.note}</span>}
                    </>
                  ) : (
                    <>
                      <span className="t5Regular muted">수업 없음</span>
                      {gone && (
                        <span className="t3Regular muted">
                          {gone.title} {gone.note}
                        </span>
                      )}
                    </>
                  )}
                </span>
                {active && <span className={`t3Bold ${styles.now}`}>지금</span>}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
