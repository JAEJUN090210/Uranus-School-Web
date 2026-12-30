import type { Text } from "./week";

export type Paper = "A4" | "A3";

/** 가로로 놓은 종이의 크기(mm). */
export const PAPERS: Record<Paper, { width: number; height: number }> = {
  A4: { width: 297, height: 210 },
  A3: { width: 420, height: 297 },
};

export interface WeekSheet {
  type: "week";
  title: string;
  /** 교시마다 요일별 칸. 앞 교시에서 이어지는 칸은 null이다. */
  rows: { period: number; startsAt: string; days: (WeekCell | null)[] }[];
}

export interface WeekCell {
  /** 이어지는 교시 수. */
  span: number;
  /** 시간이 겹치는 수업이 있으면 여러 개다. 하지 않는 수업이면 title이 비어 있다. */
  lessons: Text[];
}
