import { placeOf } from "@/shared/labels";
import { type Person, type Side, useDirectory, useLive } from "./data";
import { useIsAdmin } from "./me";
import { type Status, type Swap, useAllSwaps, useMySwaps } from "./swaps";

/** 교사가 낸 대강이나 보강의 신청. 대강이면 requester가 빠지고, 보강이면 requester가 수업한다. */
export interface ChangeRequest {
  id: string;
  kind: "SUBSTITUTION" | "MAKEUP";
  status: Status;
  requester: Person;
  /** 대신할 교사. 보강이면 없다. */
  substitute: Person | null;
  date: string;
  period: number;
  length: number;
  classes: string[];
  lesson: string;
  room: string | null;
  reason: string;
  note: string | null;
  createdAt: string;
  expiresAt: string;
}

export const useMyRequests = () => useLive<ChangeRequest[]>("/teacher/requests");
const useAllRequests = () => useLive<ChangeRequest[]>("/teacher/admin/requests", useIsAdmin());

/** 한 목록에서 함께 보여주는 교체와 신청. */
export interface Item {
  id: string;
  kind: "교체" | "대강" | "보강";
  status: Status;
  requester: Person;
  /** 수락하거나 거절하는 교사. 보강이면 없다. */
  peer: Person | null;
  classes: string;
  /** 표에 적을 요청한 교사의 수업과 상대의 수업. */
  mine: { lesson: string; place: string };
  theirs: { lesson: string; place: string } | undefined;
  details: { label: string; lines: string[] }[];
  reason: string;
  note: string | null;
  createdAt: string;
  expiresAt: string;
  /** 답을 보낼 경로. */
  path: "swaps" | "requests";
}

function ofSwap(swap: Swap): Item {
  const { requester, peer } = swap;
  const detail = (label: string, from: Side, to: Side) => ({
    label,
    lines: [
      `${from.teacher.name} · ${from.classes.join(", ")} ${from.lesson}`,
      `${placeOf(from)} → ${placeOf(to)}`,
    ],
  });
  return {
    ...swap,
    kind: "교체",
    requester: requester.teacher,
    peer: peer.teacher,
    classes: requester.classes.join(", "),
    mine: { lesson: requester.lesson, place: placeOf(requester) },
    theirs: { lesson: peer.lesson, place: placeOf(peer) },
    details: [detail("요청한 교사", requester, peer), detail("상대 교사", peer, requester)],
    path: "swaps",
  };
}

function ofRequest(request: ChangeRequest): Item {
  const { requester, substitute, lesson } = request;
  const classes = request.classes.join(", ");
  const place = placeOf(request);
  return {
    ...request,
    kind: substitute ? "대강" : "보강",
    peer: substitute,
    classes,
    mine: { lesson, place },
    theirs: undefined,
    details: [
      { label: "수업", lines: [`${classes} ${lesson}`, place] },
      ...(substitute
        ? [
            { label: "원래 교사", lines: [requester.name] },
            { label: "대신할 교사", lines: [substitute.name] },
          ]
        : [
            { label: "교사", lines: [requester.name] },
            { label: "교실", lines: [request.room ?? "정하지 않음"] },
          ]),
    ],
    path: "requests",
  };
}

/** 최근에 요청한 것부터 섞어서 보여준다. */
const merge = (swaps: Swap[] | undefined, requests: ChangeRequest[] | undefined) =>
  swaps &&
  requests &&
  [...swaps.map(ofSwap), ...requests.map(ofRequest)].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

/** 내가 요청했거나 받은 교체와 신청. */
export function useMyItems() {
  const swaps = useMySwaps();
  const requests = useMyRequests();
  return { data: merge(swaps.data, requests.data), error: swaps.error ?? requests.error };
}

/** 학교의 모든 교체와 신청. 관리자만 볼 수 있다. */
export function useAllItems() {
  const swaps = useAllSwaps();
  const requests = useAllRequests();
  return { data: merge(swaps.data, requests.data), error: swaps.error ?? requests.error };
}

/** 내가 답해야 하는 요청의 수. 관리자는 승인할 요청도 센다. */
export function useAwaiting(): number {
  const teacherId = useDirectory().data?.teacherId;
  const mine = useMyItems().data ?? [];
  const all = useAllItems().data ?? [];
  return (
    mine.filter((item) => item.status === "PEER_PENDING" && item.peer?.id === teacherId).length +
    all.filter((item) => item.status === "ADMIN_PENDING").length
  );
}
