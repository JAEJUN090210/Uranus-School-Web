import { request } from "@uranus/shared/api";
import { useSavedQuery } from "@/shared/useSavedQuery";
import { addDays, type Week } from "@/shared/week";

export interface Directory {
  /** 로그인한 사람의 교사 자료. 수업을 맡지 않은 관리자면 null이다. */
  teacherId: string | null;
  classes: { grade: number; number: number }[];
  teachers: { id: string; name: string }[];
  rooms: { id: string; name: string }[];
  /** 보강을 신청할 때 고를 과목. */
  subjects: { id: string; name: string }[];
}

export interface Person {
  id: string;
  name: string;
}

/** 정한 날짜의 수업을 다른 교사가 대신한다. date는 실제로 수업하는 날이다. */
export interface Substitution {
  id: string;
  blockId: string;
  date: string;
  period: number;
  length: number;
  classes: string[];
  lesson: string;
  teacher: Person;
  substitute: Person;
  reason: string | null;
}

/** 정한 날짜의 빈 시간에 한 번 더 하는 수업. */
export interface Makeup {
  id: string;
  date: string;
  period: number;
  length: number;
  schoolClass: string;
  lesson: string;
  teacher: Person;
  room: string | null;
  reason: string | null;
}

/** 교체하기 전의 수업 하나. */
export interface Side {
  teacher: Person;
  blockId: string;
  date: string;
  period: number;
  length: number;
  classes: string[];
  lesson: string;
}

/**
 * 화면으로 돌아올 때와 5분마다 확인하고, 연결이 끊기면 마지막으로 받은 것을 보여준다.
 * 함께 쓰는 컴퓨터에 남지 않도록 브라우저에는 저장하지 않는다.
 */
export const useLive = <T>(path: string | undefined, enabled = true) =>
  useSavedQuery<T>({
    name: path,
    fetch: () => request<T>("GET", path as string),
    enabled,
  });

export const useDirectory = () => useLive<Directory>("/teacher/directory");

/** query는 "grade=1&number=2"처럼 누구의 시간표인지 정한다. 비어 있으면 본인이다. */
export const useWeek = (query: string | undefined, monday: string) =>
  useLive<Week>(
    query === undefined
      ? undefined
      : `/teacher/timetable?${query}${query === "" ? "" : "&"}date=${monday}`,
  );

/** 로그인한 교사가 빠지거나 대신하는 그 주의 대강. */
export const useMySubstitutions = (monday: string) =>
  useLive<Substitution[]>(`/teacher/substitutions?from=${monday}&to=${addDays(monday, 4)}`);

/** 로그인한 교사가 그 주에 하는 보강. */
export const useMyMakeups = (monday: string) =>
  useLive<Makeup[]>(`/teacher/makeups?from=${monday}&to=${addDays(monday, 4)}`);

export const isPast = (date: string, startsAt: string, now: Date) =>
  new Date(`${date}T${startsAt || "00:00"}`) <= now;
