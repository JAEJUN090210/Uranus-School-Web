import { ActionButton } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { SelectField } from "@uranus/shared/components/SelectField";
import { useToast } from "@uranus/shared/components/Toast";
import { messageOf } from "@uranus/shared/errors";
import { type FormEvent, useState } from "react";
import { DayList } from "@/components/DayList";
import { WeekTable } from "@/components/WeekTable";
import { useNarrow } from "@/shared/useNarrow";
import { useNow } from "@/shared/useNow";
import { covers, currentMonday, longestPeriods, type Week, weekLabel } from "@/shared/week";
import styles from "./Changes.module.css";
import { isPast, useDirectory, useWeek } from "./data";
import { PeriodRange } from "./PeriodRange";
import screen from "./Screen.module.css";
import { useGuard, useUnsaved } from "./UnsavedGuard";
import view from "./WeekView.module.css";

/** 보강을 넣으려고 누른 빈칸. */
export interface Blank {
  date: string;
  period: number;
}

const isWeekend = (date: string) => [0, 6].includes(new Date(`${date}T00:00`).getDay());

/** 비어 있는 시간에 자신이 할 보강을 신청한다. 고른 반의 시간표를 보면서 시간을 정한다. */
export function MakeupRequest({ blank, onClose }: { blank: Blank; onClose: () => void }) {
  const now = useNow();
  const narrow = useNarrow();
  const { leave } = useGuard();
  const toast = useToast();
  const queries = useQueryClient();
  const directory = useDirectory().data;
  const [initial] = useState(() => ({
    date: blank.date,
    /** "1-2" */
    schoolClass: "",
    subjectId: "",
    roomId: "",
    range: { first: blank.period, last: blank.period },
    reason: "",
  }));
  const [draft, setDraft] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  useUnsaved(JSON.stringify(draft) !== JSON.stringify(initial));

  const { date, range } = draft;
  const [grade, number] = draft.schoolClass.split("-");
  const valid = date !== "" && !isWeekend(date);
  const monday = currentMonday(new Date(`${valid ? date : blank.date}T00:00`));
  const classWeek = useWeek(number && `grade=${grade}&number=${number}`, monday);
  const mine = useWeek("", monday).data;
  const roomWeek = useWeek(draft.roomId ? `roomId=${draft.roomId}` : undefined, monday).data;
  // 교사의 시간표에서 가장 늦게 끝나는 날의 교시까지 신청할 수 있다.
  const periods = mine && valid ? longestPeriods(mine) : [];
  const isTaken = (week: Week | undefined, period: number) =>
    week?.days.find((day) => day.date === date)?.lessons.some((lesson) => covers(lesson, period)) ??
    false;
  const problemOf = (period: number) => {
    if (isPast(date, periods[period - 1]?.startsAt.slice(0, 5) ?? "", now)) return "지난 시간";
    if (isTaken(classWeek.data, period)) return "반 수업";
    if (isTaken(mine, period)) return "내 수업";
    if (isTaken(roomWeek, period)) return "교실 사용";
    return undefined;
  };
  const length = range.last - range.first + 1;
  // 날짜나 반을 바꾸면 골라 둔 교시에 다른 수업이 있을 수 있다.
  const clash =
    range.first > 0 &&
    periods.length > 0 &&
    Array.from({ length }, (_, index) => range.first + index).some(problemOf);
  const missing = !valid || !number || !draft.subjectId || !range.first;

  const sending = useMutation({
    mutationFn: () =>
      request<unknown>("POST", "/teacher/requests/makeup", {
        date,
        period: range.first,
        length,
        grade: Number(grade),
        number: Number(number),
        subjectId: draft.subjectId,
        roomId: draft.roomId || null,
        reason: draft.reason.trim(),
      }),
    onSuccess: async () => {
      onClose();
      await queries.invalidateQueries();
      toast("보강을 신청했어요. 관리자가 승인하면 시간표에 반영돼요");
    },
    // 그사이 다른 수업이 들어왔을 수 있으므로 다시 확인한다.
    onError: () => queries.invalidateQueries(),
  });
  const change = (part: Partial<typeof draft>) => {
    sending.reset();
    setDraft((current) => ({ ...current, ...part }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!missing && !clash && draft.reason.trim() && !sending.isPending) sending.mutate();
  };
  const pickable = (value: string, items: { id: string; name: string }[]) => [
    ...(value ? [] : [{ value: "", label: "골라 주세요" }]),
    ...items.map(({ id, name }) => ({ value: id, label: name })),
  ];
  const classes = (directory?.classes ?? []).map((item) => {
    const name = `${item.grade}-${item.number}`;
    return { id: name, name };
  });

  const timetable = (
    <section key="timetable" className={screen.card} aria-label="학급 시간표">
      <div className={view.week}>
        <h2 className="t6Bold">{weekLabel(monday)}</h2>
        {number && (
          <span className="t4Regular muted">
            {grade}학년 {number}반
          </span>
        )}
      </div>
      {classWeek.error ? <Notice tone="critical">{messageOf(classWeek.error)}</Notice> : null}
      {!number && (
        <p className={`t5Regular ${screen.empty}`}>학급을 고르면 시간표를 보여 드려요.</p>
      )}
      {classWeek.data &&
        (narrow ? (
          <DayList key={date} week={classWeek.data} view="class" now={now} start={date} />
        ) : (
          <WeekTable week={classWeek.data} view="class" now={now} />
        ))}
    </section>
  );
  const form = (
    <section key="form" className={screen.card} aria-label="보강 신청">
      <form className={screen.form} onSubmit={submit} noValidate>
        <h2 className="t6Bold">보강 신청</h2>
        <FormField
          label="날짜"
          type="date"
          value={date}
          onValueChange={(value) => change({ date: value })}
          error={date !== "" && !valid ? "주말에는 넣을 수 없어요." : undefined}
        />
        <div className={styles.range}>
          <SelectField
            label="학급"
            value={draft.schoolClass}
            options={pickable(draft.schoolClass, classes)}
            onValueChange={(schoolClass) => change({ schoolClass })}
          />
          <SelectField
            label="과목"
            value={draft.subjectId}
            options={pickable(draft.subjectId, directory?.subjects ?? [])}
            onValueChange={(subjectId) => change({ subjectId })}
          />
        </div>
        <SelectField
          label="교실"
          value={draft.roomId}
          options={[
            { value: "", label: "정하지 않음" },
            ...(directory?.rooms ?? []).map(({ id, name }) => ({ value: id, label: name })),
          ]}
          onValueChange={(roomId) => change({ roomId })}
        />
        <PeriodRange
          value={range}
          periods={periods}
          problemOf={problemOf}
          onValueChange={(next) => change({ range: next })}
        />
        <FormField
          label="사유"
          maxLength={200}
          value={draft.reason}
          onValueChange={(reason) => change({ reason })}
          description="관리자에게만 보여요."
          error={submitted && !draft.reason.trim() ? "사유를 써 주세요." : undefined}
        />
        {clash ? (
          <Notice tone="critical">고른 교시에 다른 수업이 있어요.</Notice>
        ) : (
          submitted &&
          missing && <Notice tone="critical">날짜, 학급, 과목, 교시를 골라 주세요.</Notice>
        )}
        {sending.error ? <Notice tone="critical">{messageOf(sending.error)}</Notice> : null}
        <div className={screen.actions}>
          <ActionButton
            type="button"
            variant="neutralWeak"
            size="large"
            onClick={() => leave(onClose)}
          >
            그만두기
          </ActionButton>
          <ActionButton type="submit" variant="brandSolid" size="large" loading={sending.isPending}>
            신청하기
          </ActionButton>
        </div>
      </form>
    </section>
  );

  return (
    <>
      <header className={screen.header}>
        <div className={screen.title}>
          <div className={screen.name}>
            <button
              type="button"
              className={`t4Regular ${screen.back}`}
              onClick={() => leave(onClose)}
            >
              내 시간표
            </button>
            <h1 className="screenTitle">보강 신청</h1>
          </div>
        </div>
      </header>
      <div className={screen.content}>
        {/* 휴대폰에서는 반을 먼저 골라야 시간표가 나오므로 입력 칸을 위에 둔다. */}
        <div className={screen.layout}>{narrow ? [form, timetable] : [timetable, form]}</div>
      </div>
    </>
  );
}
