import { useMemo, useSyncExternalStore } from "react";
import { readSaved, storage } from "./saved";

/** number가 null이면 그 학년 전체이다. */
export interface Target {
  grade: number;
  number: number | null;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  /** 학생에게 이름을 숨기는 학교면 null이다. */
  author: string | null;
  mine: boolean;
  wholeSchool: boolean;
  targets: Target[];
  pinned: boolean;
  createdAt: string;
  /** 고친 적이 없으면 null이다. */
  editedAt: string | null;
}

/** "학교 전체", "1학년, 2-3" */
export const targetLabel = ({ wholeSchool, targets }: Pick<Notice, "wholeSchool" | "targets">) =>
  wholeSchool
    ? "학교 전체"
    : targets
        .map(({ grade, number }) => (number === null ? `${grade}학년` : `${grade}-${number}`))
        .join(", ");

/**
 * 글에서 주소를 찾아 나눈다. 홀수 번째가 주소이다.
 * 주소 바로 뒤에 붙은 한글과 문장 부호는 주소로 보지 않는다.
 */
export function splitLinks(text: string): string[] {
  return text.split(/(https?:\/\/[!-~]*[\w/=&#%+-])/g);
}

/** 읽은 공지. 고치면 다시 읽지 않은 것이 되도록 마지막으로 바뀐 때를 함께 적는다. */
type Marks = Record<string, string>;

const stampOf = (notice: Notice) => notice.editedAt ?? notice.createdAt;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** 읽었는지는 서버에 보내지 않고 이 브라우저에만 저장한다. key는 사람마다 다르게 정한다. */
export function useReadNotices(key: string, notices: Notice[] | undefined) {
  const raw = useSyncExternalStore(subscribe, () => storage.get(key));
  const marks = useMemo(() => (raw && readSaved<Marks>(key)) || {}, [raw, key]);
  const isRead = (notice: Notice) => notice.mine || marks[notice.id] === stampOf(notice);
  const markRead = (notice: Notice) => {
    if (isRead(notice)) return;
    // 지워진 공지의 기록이 쌓이지 않게 지금 있는 것만 남긴다.
    const kept = (notices ?? []).filter((item) => marks[item.id]).map((item) => item.id);
    const next: Marks = Object.fromEntries(kept.map((id) => [id, marks[id] as string]));
    next[notice.id] = stampOf(notice);
    storage.set(key, JSON.stringify(next));
    for (const listener of listeners) listener();
  };
  return { isRead, markRead, unread: (notices ?? []).filter((item) => !isRead(item)).length };
}
