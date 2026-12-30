import { DAYS } from "./days";
import type { WeekSheet } from "./paper";

/** 공개된 시간표의 하루. 날짜는 2027-03-08, 시각은 09:00:00 형식이다. */
export interface Day {
  date: string;
  inTerm: boolean;
  /** 이 날 적용되는 시간표를 공개한 때. 공개한 시간표가 없으면 null이다. */
  publishedAt: string | null;
  periods: { startsAt: string; endsAt: string }[];
  lessons: Lesson[];
  /** 원래 이 날이지만 하지 않는 수업. 교체로 옮겨 갔거나, 이 교사 대신 다른 교사가 맡았다. */
  removed?: Lesson[];
}

/** 교체로 옮겨 온 때나 옮겨 간 때. */
export interface Time {
  date: string;
  period: number;
}

/** 이동수업이면 name에 묶음 이름이 있고 sections가 여러 개일 수 있다. */
export interface Lesson {
  id: string;
  lessonId: string;
  period: number;
  length: number;
  name: string | null;
  classes: string[];
  movedFrom?: Time | null;
  movedTo?: Time | null;
  sections: Section[];
}

export interface Section {
  subjectId: string;
  subject: string;
  shortName: string;
  room: string | null;
  /** 그 날 실제로 수업하는 교사. */
  teachers: string[];
  /** 보강이면 원래 담당 교사. 학생에게 이름을 숨기는 학교면 비어 있다. */
  originalTeachers?: string[] | null;
}

export interface Week {
  days: Day[];
}

/** 누구의 시간표인지. 칸에 적는 내용이 달라진다. */
export type View = "class" | "teacher" | "room";

/** 이 컴퓨터의 날짜를 2027-03-08 형식으로 적는다. */
export const dateOf = (date: Date) => date.toLocaleDateString("sv-SE");

const addDays = (date: string, days: number) => {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return dateOf(new Date(year, month - 1, day + days));
};

/** 처음 보여줄 주의 월요일. 토요일과 일요일에는 다음 주를 보여준다. */
export function currentMonday(now: Date): string {
  const weekday = now.getDay();
  return addDays(dateOf(now), weekday === 0 ? 1 : weekday === 6 ? 2 : 1 - weekday);
}

export const moveWeek = (monday: string, weeks: number) => addDays(monday, weeks * 7);

/** "3월 8일 ~ 12일", 달이 바뀌면 "3월 29일 ~ 4월 2일". */
export function weekLabel(monday: string): string {
  const [, month, day] = monday.split("-").map(Number);
  const [, lastMonth, lastDay] = addDays(monday, 4).split("-").map(Number);
  return `${month}월 ${day}일 ~ ${lastMonth === month ? "" : `${lastMonth}월 `}${lastDay}일`;
}

const unique = (items: (string | null)[]) => [...new Set(items.filter(Boolean))].join(", ");

export interface Text {
  title: string;
  lines: string[];
}

/** 칸에 적을 내용. 학급 시간표에서 이동수업은 묶음 이름과 과목들을 적는다. */
export function textOf(lesson: Lesson, view: View): Text {
  const subjects = unique(lesson.sections.map((section) => section.subject));
  if (view === "class" && lesson.name) return { title: lesson.name, lines: [subjects] };
  const classes = lesson.classes.join(", ");
  const rooms = unique(lesson.sections.map((section) => section.room));
  const teachers = unique(lesson.sections.flatMap((section) => section.teachers));
  const lines = {
    class: [teachers, rooms],
    teacher: [classes, rooms],
    room: [classes, teachers],
  }[view];
  return { title: subjects, lines: lines.filter(Boolean) };
}

type Span = Pick<Lesson, "period" | "length">;

export const covers = (lesson: Span, period: number) =>
  lesson.period <= period && period < lesson.period + lesson.length;

const overlaps = (a: Span, b: Span) =>
  a.period < b.period + b.length && b.period < a.period + a.length;

/** "9일 1교시". 달이 다르면 "4월 2일 1교시". */
function timeLabel({ date, period }: Time, from: string): string {
  const [, month, day] = date.split("-").map(Number);
  const sameMonth = date.slice(0, 7) === from.slice(0, 7);
  return `${sameMonth ? "" : `${month}월 `}${day}일 ${period}교시`;
}

export interface Change {
  label: "보강" | "교체" | "교체·보강";
  /** 바뀌기 전의 내용. 알려줄 것이 없으면 비어 있다. */
  note: string;
}

/** 이 날만 바뀐 수업이면 무엇이 바뀌었는지. */
export function changeOf(day: Day, lesson: Lesson, view: View): Change | undefined {
  const substituted = lesson.sections.filter((section) => section.originalTeachers);
  const notes: string[] = [];
  if (lesson.movedFrom) {
    // 학급에서는 그 자리에 있던 수업이, 교사와 교실에서는 언제 하던 수업인지가 궁금하다.
    const before = day.removed?.find((item) => item.movedTo && overlaps(item, lesson));
    notes.push(
      view === "class" && before
        ? `원래 ${textOf(before, view).title}`
        : `${timeLabel(lesson.movedFrom, day.date)}에서 옮김`,
    );
  }
  if (substituted.length > 0) {
    const names = unique(substituted.flatMap((section) => section.originalTeachers ?? []));
    // 과목을 고르지 않은 이동수업은 어느 과목이 바뀌었는지 알려준다.
    if (lesson.sections.length > 1) notes.push(unique(substituted.map((item) => item.subject)));
    else if (names) notes.push(`원래 ${names}`);
  }
  if (!lesson.movedFrom && substituted.length === 0) return undefined;
  return {
    label: !lesson.movedFrom ? "보강" : substituted.length > 0 ? "교체·보강" : "교체",
    note: notes.join(", "),
  };
}

/** 하지 않게 되어 비어 있는 자리. 그 자리에 다른 수업이 있으면 빠진다. */
export function vacancies(day: Day, view: View): { lesson: Lesson; title: string; note: string }[] {
  return (day.removed ?? [])
    .filter((lesson) => !day.lessons.some((other) => overlaps(other, lesson)))
    .map((lesson) => ({
      lesson,
      title: [textOf(lesson, view).title, view === "teacher" && lesson.classes.join(", ")]
        .filter(Boolean)
        .join(" "),
      note: lesson.movedTo
        ? `${timeLabel(lesson.movedTo, day.date)}로 옮김`
        : `${unique(lesson.sections.flatMap((section) => section.teachers))} 보강`,
    }));
}

/** 시간표가 없는 날의 이유. 시간표가 있으면 undefined이다. */
export function emptyReason(day: Day): string | undefined {
  if (!day.inTerm) return "학기가 아니에요";
  if (!day.publishedAt) return "아직 공개된 시간표가 없어요";
  return undefined;
}

/** 지금 진행 중인 교시. 쉬는 시간이거나 오늘이 아니면 undefined이다. */
export function periodNow(day: Day, now: Date): number | undefined {
  if (day.date !== dateOf(now)) return undefined;
  const time = now.toTimeString().slice(0, 8);
  const index = day.periods.findIndex(
    (period) => full(period.startsAt) <= time && time < full(period.endsAt),
  );
  return index < 0 ? undefined : index + 1;
}

/** 서버는 초가 0이면 09:00처럼 줄여 보낼 수 있다. */
const full = (time: string) => (time.length === 5 ? `${time}:00` : time);

/** 가장 늦게 끝나는 날의 교시 시각. */
export const longestPeriods = (week: Week) =>
  week.days.reduce<Day["periods"]>(
    (longest, day) => (day.periods.length > longest.length ? day.periods : longest),
    [],
  );

/** 인쇄할 종이 한 장. */
export function sheetOf(week: Week, view: View, title: string): WeekSheet {
  return {
    type: "week",
    title,
    rows: longestPeriods(week).map((times, index) => {
      const period = index + 1;
      return {
        period,
        startsAt: times.startsAt.slice(0, 5),
        days: DAYS.map((_, order) => {
          const today = week.days[order];
          const lessons = today?.lessons ?? [];
          const starting = lessons.filter((lesson) => lesson.period === period);
          if (starting.length > 0) {
            return {
              span: Math.max(...starting.map((lesson) => lesson.length)),
              lessons: starting.map((lesson) => {
                const text = textOf(lesson, view);
                const change = today && changeOf(today, lesson, view);
                if (!change) return text;
                // 줄이 늘어 종이를 넘지 않게 한 줄로 합친다.
                const note = [change.label, change.note].filter(Boolean).join(" · ");
                return { title: text.title, lines: [text.lines.join(" · "), note].filter(Boolean) };
              }),
            };
          }
          const vacant = today ? vacancies(today, view) : [];
          const gone = vacant.find(({ lesson }) => lesson.period === period);
          if (gone) {
            return {
              span: gone.lesson.length,
              lessons: [{ title: "", lines: [gone.title, gone.note] }],
            };
          }
          const continued = [...lessons, ...vacant.map(({ lesson }) => lesson)].some(
            (lesson) => lesson.period < period && covers(lesson, period),
          );
          return continued ? null : { span: 1, lessons: [] };
        }),
      };
    }),
  };
}

/** 받은 시각. 오늘이면 시각만, 아니면 날짜도 적는다. */
export function receivedAt(at: number, now: Date): string {
  const date = new Date(at);
  // 실행 환경에 따라 AM으로 적히기도 해서 직접 적는다.
  const hour = date.getHours();
  const time = `${hour < 12 ? "오전" : "오후"} ${hour % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")}`;
  return dateOf(date) === dateOf(now)
    ? time
    : `${date.getMonth() + 1}월 ${date.getDate()}일 ${time}`;
}
