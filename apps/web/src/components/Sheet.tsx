"use client";

import type { ReactNode } from "react";
import { DAYS } from "@/shared/days";
import { PAPERS, type Paper, type WeekSheet } from "@/shared/paper";
import styles from "./sheet.module.css";

/** 종이 한 장. 미리 보기와 인쇄가 같은 모양을 쓴다. */
export function Sheet(props: {
  title: string;
  paper: Paper;
  /** 제목 옆에 작게 적을 내용. */
  note: ReactNode;
  /** 제목을 가운데에 놓는다. */
  center?: boolean;
  children: ReactNode;
}) {
  const { width, height } = PAPERS[props.paper];
  return (
    <article
      className={styles.sheet}
      style={{ width: `${width}mm`, height: `${height}mm` }}
      aria-label={props.title}
    >
      <header className={styles.header} data-center={props.center ? "" : undefined}>
        <h2>{props.title}</h2>
        <p>{props.note}</p>
      </header>
      {props.children}
    </article>
  );
}

/** 한 사람이나 한 반의 일주일 시간표. */
export function WeekSheetTable({ sheet, paper }: { sheet: WeekSheet; paper: Paper }) {
  // 종이의 여백, 제목, 요일 줄을 뺀 높이를 교시가 나눠 갖는다.
  const bodyHeight = PAPERS[paper].height - 44;
  return (
    <table className={styles.week}>
      <thead>
        <tr>
          <th scope="col">교시</th>
          {DAYS.map((day) => (
            <th key={day} scope="col">
              {day}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sheet.rows.map((row) => (
          <tr key={row.period} style={{ height: `${bodyHeight / sheet.rows.length}mm` }}>
            <th scope="row">
              {row.period}
              <small>{row.startsAt}</small>
            </th>
            {row.days.map(
              (cell, day) =>
                cell && (
                  <td key={DAYS[day]} rowSpan={cell.span}>
                    {cell.lessons.map((lesson, index) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: 한 칸에 겹친 수업은 순서가 바뀌지 않는다.
                      <div key={index} className={styles.lesson}>
                        {lesson.title && <strong>{lesson.title}</strong>}
                        {lesson.lines.map((line) => (
                          <span key={line}>{line}</span>
                        ))}
                      </div>
                    ))}
                  </td>
                ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
