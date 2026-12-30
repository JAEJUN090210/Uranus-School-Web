import { DAYS } from "./days";

export const shortDate = (date: string) => {
  const [, month, day] = date.split("-").map(Number);
  return `${month}월 ${day}일`;
};

/** "3월 8일 월" */
export const dayLabel = (date: string) =>
  `${shortDate(date)} ${DAYS[new Date(`${date}T00:00`).getDay() - 1] ?? ""}`.trim();

/** "1교시", 이어서 하면 "1~2교시". */
export const periodLabel = ({ period, length }: { period: number; length: number }) =>
  length > 1 ? `${period}~${period + length - 1}교시` : `${period}교시`;

export const placeOf = (item: { date: string; period: number; length: number }) =>
  `${dayLabel(item.date)} ${periodLabel(item)}`;
