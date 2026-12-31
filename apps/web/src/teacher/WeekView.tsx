import { ActionButton } from "@seed-design/react";
import { Notice } from "@uranus/shared/components/Notice";
import { isNetworkError, messageOf } from "@uranus/shared/errors";
import { type ComponentProps, type ReactNode, useState } from "react";
import { DayList } from "@/components/DayList";
import { Disconnected } from "@/components/Disconnected";
import { Paper, printPaper } from "@/components/Paper";
import { Sheet, WeekSheetTable } from "@/components/Sheet";
import { WeekTable } from "@/components/WeekTable";
import { useChangeNotice } from "@/shared/useChangeNotice";
import { useNarrow } from "@/shared/useNarrow";
import { useNow } from "@/shared/useNow";
import { currentMonday, emptyReason, moveWeek, sheetOf, type View, weekLabel } from "@/shared/week";
import { useWeek } from "./data";
import { useMe } from "./me";
import screen from "./Screen.module.css";
import styles from "./WeekView.module.css";

/** 한 주의 시간표. 주를 옮기고, 인쇄하고, 연결이 끊기면 마지막으로 받은 것을 보여준다. */
export function WeekView(props: {
  heading: string;
  /** 누구의 시간표인지. 아직 고르지 않았으면 undefined이다. */
  name: string | undefined;
  view: View;
  query: string | undefined;
  /** 다른 시간표를 고르는 버튼. */
  tools?: ReactNode;
  /** 고를 수 있는 시간표가 없을 때의 안내. */
  empty?: ReactNode;
  /** 제목 아래에 적을 안내. */
  guide?: string;
  /** 이 날이 속한 주부터 보여준다. 지난 주이거나 없으면 이번 주이다. */
  start?: string;
  /** 표의 수업을 누를 수 있게 한다. */
  markOf?: ComponentProps<typeof WeekTable>["markOf"];
  /** 표의 빈칸을 누를 수 있게 한다. */
  emptyMarkOf?: ComponentProps<typeof WeekTable>["emptyMarkOf"];
  /** 주 이름 옆에 적을 안내. */
  hint?: string;
  /** 표 아래에 그 주에 맞춰 보여줄 내용. */
  below?: (monday: string) => ReactNode;
}) {
  const { heading, name, view, query, empty } = props;
  const me = useMe();
  const narrow = useNarrow();
  const now = useNow();
  const [picked, setPicked] = useState(() => {
    const start = props.start && currentMonday(new Date(`${props.start}T00:00`));
    return start && start > currentMonday(new Date()) ? start : undefined;
  });
  const thisWeek = currentMonday(now);
  // 고르지 않았으면 날짜가 바뀔 때 저절로 다음 주로 넘어간다.
  const monday = picked ?? thisWeek;
  const week = useWeek(query, monday);
  useChangeNotice(`${query}|${monday}`, week.data);

  const disconnected = isNetworkError(week.error);
  const reasons = week.data?.days.map(emptyReason) ?? [];
  // 닷새 모두 같은 이유로 비어 있으면 표 대신 한 번만 알려준다.
  const reason = reasons.every((item) => item === reasons[0]) ? reasons[0] : undefined;
  const printable = week.data && name && !reason;

  return (
    <>
      <header className={screen.header}>
        <div className={screen.title}>
          <h1 className="screenTitle">{heading}</h1>
          <div className={styles.buttons}>
            <ActionButton
              variant="neutralWeak"
              size="medium"
              onClick={() => setPicked(moveWeek(monday, -1))}
            >
              이전 주
            </ActionButton>
            <ActionButton
              variant="neutralWeak"
              size="medium"
              disabled={monday === thisWeek}
              onClick={() => setPicked(undefined)}
            >
              이번 주
            </ActionButton>
            <ActionButton
              variant="neutralWeak"
              size="medium"
              onClick={() => setPicked(moveWeek(monday, 1))}
            >
              다음 주
            </ActionButton>
            <ActionButton
              variant="neutralWeak"
              size="medium"
              disabled={!printable}
              onClick={() => printPaper(`${name} 시간표 ${weekLabel(monday)}`)}
            >
              인쇄
            </ActionButton>
          </div>
        </div>
        {props.guide && <p className="t4Regular muted">{props.guide}</p>}
      </header>
      <div className={`${screen.content} ${props.below ? styles.scroll : ""}`}>
        {disconnected && (
          <Disconnected
            at={week.data ? week.dataUpdatedAt : undefined}
            now={now}
            retry={() => week.refetch()}
          />
        )}
        <section className={screen.card} aria-label={`${name ?? ""} 시간표`}>
          {props.tools && <div className={styles.tools}>{props.tools}</div>}
          {empty ?? (
            <>
              <div className={styles.week}>
                <h2 className="t6Bold">{weekLabel(monday)}</h2>
                {name && <span className="t4Regular muted">{name}</span>}
                {props.hint && week.data && !reason && (
                  <span className={`t4Regular muted ${styles.hint}`}>{props.hint}</span>
                )}
              </div>
              {week.error && !disconnected ? (
                <Notice tone="critical">
                  {(week.error as unknown as { code?: string }).code === "NOT_FOUND" && query === ""
                    ? "이 계정에 연결된 교사 자료가 없어요. 학교 관리자에게 알려 주세요."
                    : messageOf(week.error)}
                </Notice>
              ) : null}
              {reason && <p className={`t5Regular ${screen.empty}`}>{reason}.</p>}
              {disconnected && !week.data && (
                <p className={`t5Regular ${screen.empty}`}>
                  이 주의 시간표는 받아 둔 적이 없어서 보여 드릴 수 없어요.
                </p>
              )}
              {week.data &&
                !reason &&
                (narrow ? (
                  <DayList
                    key={`${query}|${monday}`}
                    week={week.data}
                    view={view}
                    now={now}
                    start={props.start}
                    markOf={props.markOf}
                    emptyMarkOf={props.emptyMarkOf}
                  />
                ) : (
                  <WeekTable
                    week={week.data}
                    view={view}
                    now={now}
                    markOf={props.markOf}
                    emptyMarkOf={props.emptyMarkOf}
                  />
                ))}
            </>
          )}
        </section>
        {props.below?.(monday)}
      </div>
      {printable && week.data && (
        <Paper paper="A4">
          <Sheet
            title={`${name} 시간표`}
            paper="A4"
            note={`${me.school.name} · ${weekLabel(monday)}`}
          >
            <WeekSheetTable sheet={sheetOf(week.data, view, `${name} 시간표`)} paper="A4" />
          </Sheet>
        </Paper>
      )}
    </>
  );
}
