import { readSaved, savedStore, storage } from "@/shared/saved";
import type { Choices } from "./choices";

/** 이 브라우저에 저장하는 전부. 이름이나 학번은 받지 않는다. */
export interface Profile {
  code: string;
  school: string;
  grade: number;
  number: number;
  choices: Choices;
}

const KEY = "student-profile";

/** 마지막으로 받은 시간표. 반을 바꾸면 지운다. */
export const weeks = savedStore("student-week:");

/** 마지막으로 받은 공지. 반을 바꾸면 지운다. */
export const notices = savedStore("student-notice:");

export const profileStore = {
  load: () => readSaved<Profile>(KEY),
  save: (profile: Profile) => storage.set(KEY, JSON.stringify(profile)),
};

export const READ_NOTICES = "student-notices-read";

/** 함께 쓰는 컴퓨터에서 다음 사람이 보지 않게 모두 지운다. */
export function forgetAll() {
  storage.remove(KEY);
  storage.remove(READ_NOTICES);
  weeks.clear();
  notices.clear();
}

export const className = ({ grade, number }: Pick<Profile, "grade" | "number">) =>
  `${grade}학년 ${number}반`;
