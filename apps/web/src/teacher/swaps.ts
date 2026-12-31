import { useQuery } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import { type Person, type Side, useDirectory, useLive } from "./data";
import { useIsAdmin } from "./me";

/** 오늘부터 이만큼 안의 수업만 교체할 수 있다. */
export const SWAP_WEEKS = 4;

export type Status =
  "PEER_PENDING" | "ADMIN_PENDING" | "APPLIED" | "REJECTED" | "RETURNED" | "CANCELLED" | "EXPIRED";

/** 두 교사가 수업 자리를 바꾸는 요청. expiresAt은 먼저 하는 수업의 시작 시각이다. */
export interface Swap {
  id: string;
  status: Status;
  requester: Side;
  peer: Side;
  reason: string;
  /** 거절, 반려, 취소한 이유. */
  note: string | null;
  createdAt: string;
  expiresAt: string;
}

export type Problem =
  | "ALREADY_CHANGED"
  | "PARTLY_CLOSED"
  | "REQUEST_IN_PROGRESS"
  | "PEER_WITHOUT_ACCOUNT"
  | "REQUESTER_BUSY"
  | "PEER_BUSY"
  | "REQUESTER_UNAVAILABLE"
  | "PEER_UNAVAILABLE"
  | "ROOM_BUSY";

/** 바꿀 상대 수업. problem이 있으면 바꿀 수 없다. */
export interface Option {
  blockId: string;
  date: string;
  period: number;
  length: number;
  lesson: string;
  teacher: Person;
  problem: Problem | null;
}

/** 칸에 적을 만큼 짧은 이유. */
export const PROBLEMS: Record<Problem, string> = {
  ALREADY_CHANGED: "이미 바뀐 수업",
  PARTLY_CLOSED: "일부만 하는 수업",
  REQUEST_IN_PROGRESS: "교체 요청 중",
  PEER_WITHOUT_ACCOUNT: "계정 없는 교사",
  REQUESTER_BUSY: "내 수업과 겹쳐요",
  PEER_BUSY: "상대 수업과 겹쳐요",
  REQUESTER_UNAVAILABLE: "내가 안 되는 시간",
  PEER_UNAVAILABLE: "상대가 안 되는 시간",
  ROOM_BUSY: "교실이 겹쳐요",
};

export const isPending = (swap: Pick<Swap, "status">) =>
  swap.status === "PEER_PENDING" || swap.status === "ADMIN_PENDING";

/** 내가 요청했거나 받은 교체. */
export const useMySwaps = () => useLive<Swap[]>("/teacher/swaps");

/** 학교의 모든 교체. 관리자만 볼 수 있다. */
export const useAllSwaps = () => useLive<Swap[]>("/teacher/admin/swaps", useIsAdmin());

export const useOptions = (blockId: string, date: string) => {
  const path = `/teacher/swaps/options?blockId=${blockId}&date=${date}`;
  return useQuery({ queryKey: [path], queryFn: () => request<Option[]>("GET", path) });
};

/** 내가 답해야 하는 요청의 수. 관리자는 승인할 요청도 센다. */
export function useAwaiting(): number {
  const teacherId = useDirectory().data?.teacherId;
  const mine = useMySwaps().data ?? [];
  const all = useAllSwaps().data ?? [];
  return (
    mine.filter((swap) => swap.status === "PEER_PENDING" && swap.peer.teacher.id === teacherId)
      .length + all.filter((swap) => swap.status === "ADMIN_PENDING").length
  );
}
