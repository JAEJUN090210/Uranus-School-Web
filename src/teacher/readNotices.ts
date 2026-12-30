import { type Notice, useReadNotices } from "@/shared/notices";
import { useLive } from "./data";
import { useMe } from "./me";

/** 이번 학기의 모든 공지. */
export const useNotices = () => useLive<Notice[]>("/teacher/notices");

/** 읽었는지는 이 브라우저에만 적는다. 공지의 내용은 저장하지 않는다. */
export const useMyReadNotices = (notices: Notice[] | undefined) =>
  useReadNotices(`notices-read:${useMe().id}`, notices);

/** 읽지 않은 공지의 수. */
export const useUnreadNotices = () => useMyReadNotices(useNotices().data).unread;
