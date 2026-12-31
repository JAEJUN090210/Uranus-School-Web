import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Mark } from "@/components/WeekTable";
import { navigate } from "@/shared/navigate";
import { changeOf, type Day, dateOf, type Lesson, moveWeek } from "@/shared/week";
import { isPast, useDirectory } from "./data";
import { LessonActions } from "./LessonActions";
import { type Blank, MakeupRequest } from "./MakeupRequest";
import { MyChanges } from "./MyChanges";
import { useMe } from "./me";
import { type ChangeRequest, useMyRequests } from "./requests";
import { type Mine, SwapRequest } from "./SwapRequest";
import { isPending, SWAP_WEEKS, useMySwaps } from "./swaps";
import { WeekView } from "./WeekView";

/** 누른 것에 따라 하고 있는 일. */
type Doing =
  | { name: "choosing"; mine: Mine }
  | { name: "swapping"; mine: Mine }
  | { name: "makeup"; blank: Blank };

/**
 * 로그인한 교사 본인의 시간표. 수업을 누르면 교체를 요청하거나 대강을 부탁하고, 빈칸을 누르면 보강을
 * 신청한다.
 */
export function MyTimetable() {
  const me = useMe();
  /** 신청하는 화면은 뒤로 가기로 나갈 수 있게 주소에도 적는다. */
  const requesting = useSearchParams().has("request");
  const [doing, setDoing] = useState<Doing>();
  /** 신청하는 화면을 닫으면 보던 날로 돌아온다. */
  const [seen, setSeen] = useState<string>();
  const directory = useDirectory().data;
  const swaps = useMySwaps().data;
  const requests = useMyRequests().data;

  const open = (next: Doing, date: string) => {
    setSeen(date);
    setDoing(next);
    if (next.name !== "choosing") navigate("/teacher", { menu: "mine", request: "1" });
  };
  const close = () => {
    setDoing(undefined);
    if (requesting) navigate("/teacher", { menu: "mine" }, { replace: true });
  };

  if (requesting && doing?.name === "swapping") {
    return <SwapRequest mine={doing.mine} onClose={close} />;
  }
  if (requesting && doing?.name === "makeup") {
    return <MakeupRequest blank={doing.blank} onClose={close} />;
  }

  // 불러오지 못했으면 이미 요청한 수업인지 알 수 없으므로 누를 수 없게 한다.
  const ready = swaps && requests && directory?.teacherId;
  const name = directory?.teachers.find(({ id }) => id === directory.teacherId)?.name;
  const isRequested = (kind: ChangeRequest["kind"], date: string, period: number) =>
    requests?.some(
      (item) =>
        item.kind === kind &&
        isPending(item) &&
        item.requester.id === directory?.teacherId &&
        item.date === date &&
        item.period <= period &&
        period < item.period + item.length,
    );
  const isOver = (day: Day, startsAt = "") => isPast(day.date, startsAt.slice(0, 5), new Date());

  const markOf = (day: Day, lesson: Lesson): Mark | undefined => {
    if (!ready || !isMine(lesson, name)) return undefined;
    if (isOver(day, day.periods[lesson.period - 1]?.startsAt)) return undefined;
    const swapping = swaps.some(
      (swap) =>
        isPending(swap) &&
        [swap.requester, swap.peer].some(
          (side) => side.blockId === lesson.id && side.date === day.date,
        ),
    );
    if (swapping) return { note: "교체 요청 중" };
    if (isRequested("SUBSTITUTION", day.date, lesson.period)) return { note: "대강 신청 중" };
    return {
      action: "바꾸기",
      onPick: () => open({ name: "choosing", mine: { day, lesson } }, day.date),
    };
  };
  const emptyMarkOf = (day: Day, period: number, startsAt: string): Mark | undefined => {
    if (!ready || isOver(day, startsAt)) return undefined;
    if (isRequested("MAKEUP", day.date, period)) return { note: "보강 신청 중" };
    return {
      action: "보강 신청하기",
      onPick: () => open({ name: "makeup", blank: { date: day.date, period } }, day.date),
    };
  };
  return (
    <>
      <WeekView
        heading="내 시간표"
        name={`${me.name} 선생님`}
        view="teacher"
        query=""
        start={seen}
        markOf={markOf}
        emptyMarkOf={emptyMarkOf}
        hint="수업이나 빈칸을 누르면 교체, 대강, 보강을 신청할 수 있어요."
        below={(monday) => <MyChanges monday={monday} />}
      />
      {doing?.name === "choosing" && (
        <LessonActions
          mine={doing.mine}
          swappable={isSwappable(doing.mine.day, doing.mine.lesson)}
          onSwap={() => open({ name: "swapping", mine: doing.mine }, doing.mine.day.date)}
          onClose={close}
        />
      )}
    </>
  );
}

/** 보강과 다른 교사 대신 하는 수업은 바꿀 수 없다. */
const isMine = (lesson: Lesson, name: string | undefined) =>
  !lesson.makeup &&
  lesson.sections.every(
    ({ originalTeachers }) => !originalTeachers || (name && originalTeachers.includes(name)),
  );

/** 이동수업, 여러 교사가 함께하는 수업, 이미 바뀌었거나 일부를 삭제한 수업, 4주가 넘는 수업은 교체할 수 없다. */
function isSwappable(day: Day, lesson: Lesson): boolean {
  return (
    lesson.name === null &&
    lesson.classes.length === 1 &&
    lesson.sections.length === 1 &&
    lesson.sections[0]?.teachers.length === 1 &&
    !changeOf(day, lesson, "teacher") &&
    !day.removed?.some((item) => item.closure && item.id === lesson.id) &&
    day.date <= moveWeek(dateOf(new Date()), SWAP_WEEKS)
  );
}
