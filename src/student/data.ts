import { type Notice, useReadNotices } from "@/shared/notices";
import { useSavedQuery } from "@/shared/useSavedQuery";
import type { Week } from "@/shared/week";
import { isCodeRejected, request } from "./api";
import { notices, type Profile, READ_NOTICES, weeks } from "./profile";

const pathOf = ({ grade, number }: Pick<Profile, "grade" | "number">, monday: string) =>
  `/timetable?grade=${grade}&number=${number}&date=${monday}`;

export const fetchWeek = (
  code: string,
  schoolClass: Pick<Profile, "grade" | "number">,
  monday: string,
) => request<Week>(code, pathOf(schoolClass, monday));

/** 학교 코드가 바뀌었으면 새 코드를 넣을 때까지 다시 묻지 않는다. */
export const useWeek = (profile: Profile, monday: string) =>
  useSavedQuery<Week>({
    name: pathOf(profile, monday),
    store: weeks,
    fetch: () => fetchWeek(profile.code, profile, monday),
    isFinal: isCodeRejected,
  });

/** 우리 반이 볼 수 있는 이번 학기의 공지. */
export function useNotices(profile: Profile) {
  const path = `/notices?grade=${profile.grade}&number=${profile.number}`;
  return useSavedQuery<Notice[]>({
    name: path,
    store: notices,
    fetch: () => request<Notice[]>(profile.code, path),
    isFinal: isCodeRejected,
  });
}

export const useReadMarks = (items: Notice[] | undefined) => useReadNotices(READ_NOTICES, items);
