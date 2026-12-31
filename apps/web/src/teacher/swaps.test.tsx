import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => import("@/testing/navigation"));

import { mockApi } from "@uranus/shared/testing/api";
import type { Day, Lesson } from "@/shared/week";
import type { Me } from "./me";
import type { Option, Status, Swap } from "./swaps";
import { TeacherApp } from "./TeacherApp";

const me = (role: Me["role"]): Me => ({
  id: "1",
  loginId: "lee",
  name: "이서연",
  role,
  mustChangePassword: false,
  school: { id: "s", name: "시험고", code: "CODE2345" },
});
const MONDAY = "2027-03-08";
const DATES = ["2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12"];

const lesson = (id: string, teacher: string, part: Partial<Lesson> = {}): Lesson => ({
  id,
  lessonId: id,
  period: 2,
  length: 1,
  name: null,
  classes: ["1-1"],
  sections: [
    { subjectId: id, subject: `${id}과목`, shortName: id, room: null, teachers: [teacher] },
  ],
  ...part,
});
/** 1-1은 월 이서연, 화 김민수, 수 박지훈, 목 최유진(2시간), 금 이동수업이다. */
const CLASS_WEEK = [
  lesson("월", "이서연"),
  lesson("화", "김민수"),
  lesson("수", "박지훈"),
  lesson("목", "최유진", { period: 1, length: 2 }),
  lesson("금", "정다은", { name: "선택 A", classes: ["1-1", "1-2"] }),
];
const weekOf = (lessons: Lesson[]): { days: Day[] } => ({
  days: DATES.map((date, index) => ({
    date,
    inTerm: true,
    publishedAt: "2027-03-01T00:00:00Z",
    periods: ["09:00", "10:00"].map((startsAt) => ({ startsAt, endsAt: startsAt })),
    lessons: lessons.filter((_, order) => order === index),
  })),
});
const option = (blockId: string, date: string, name: string, part: Partial<Option> = {}) => ({
  blockId,
  date,
  period: 2,
  length: 1,
  lesson: `${blockId}과목`,
  teacher: { id: name, name },
  problem: null,
  ...part,
});
const side = (id: string, name: string, blockId: string, date: string) => ({
  teacher: { id, name },
  blockId,
  date,
  period: 2,
  length: 1,
  classes: ["1-1"],
  lesson: `${blockId}과목`,
});
const LEE = side("t1", "이서연", "월", MONDAY);
const KIM = side("t2", "김민수", "화", "2027-03-09");
const swap = (status: Status, part: Partial<Swap> = {}): Swap => ({
  id: "w1",
  status,
  requester: KIM,
  peer: LEE,
  reason: "출장",
  note: null,
  createdAt: "2027-03-07T00:00:00Z",
  // 가짜 시계와 같은 시간대로 적는다.
  expiresAt: "2027-03-08T10:00:00",
  ...part,
});

let signedInAs: Me["role"];
let narrow: boolean;
let mine: Swap[];
let every: Swap[];
let options: Option[];
let calls: [string, unknown][];
/** 요청에 답하는 방법. 받은 요청의 상태를 바꾼다. */
let answer: (action: string) => Swap;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/teacher");
  signedInAs = "TEACHER";
  narrow = false;
  vi.stubGlobal("matchMedia", () => ({
    matches: narrow,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  mine = [];
  every = [];
  calls = [];
  options = [
    option("화", "2027-03-09", "김민수"),
    option("수", "2027-03-10", "박지훈", { problem: "PEER_BUSY" }),
  ];
  answer = () => swap("APPLIED");
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(`${MONDAY}T09:10:00`));
  mockApi(({ method, path, body }) => {
    if (path === "/teacher/me") return me(signedInAs);
    if (method === "POST") {
      calls.push([path, body]);
      const saved =
        path === "/teacher/swaps"
          ? swap("PEER_PENDING", { requester: LEE, peer: KIM })
          : answer(path.slice(path.lastIndexOf("/") + 1));
      mine = [saved];
      every = every.length > 0 ? [saved] : [];
      return saved;
    }
    if (path === "/teacher/directory") {
      return { teacherId: "t1", classes: [], teachers: [], rooms: [] };
    }
    if (path.startsWith("/teacher/swaps/options")) return options;
    if (path === "/teacher/swaps") return mine;
    if (path === "/teacher/admin/swaps") return every;
    if (path.startsWith("/teacher/timetable")) {
      return weekOf(path.includes("grade=") ? CLASS_WEEK : CLASS_WEEK.slice(0, 1));
    }
    return [];
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const show = (role: Me["role"] = "TEACHER") => {
  signedInAs = role;
  render(<TeacherApp />);
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
};
const detail = () => within(screen.getByRole("region", { name: "교체 내용" }));
const openList = async (role?: Me["role"]) => {
  const user = show(role);
  await user.click(await screen.findByRole("button", { name: /^수업 교체/ }));
  return user;
};

test("내 수업을 누르고 바꿀 수업을 골라 요청한다", async () => {
  const user = show();
  await user.click(
    await screen.findByRole("button", { name: "월요일 2교시 월과목 교체 요청하기" }),
  );
  const table = within(await screen.findByRole("region", { name: "1-1 시간표" }));
  const cell = (name: RegExp) => table.findByRole("article", { name });
  expect(await cell(/^수요일 2교시 수과목.*상대 수업과 겹쳐요/)).toBeTruthy();
  expect(await cell(/^목요일 1교시 목과목.*수업 길이가 달라요/)).toBeTruthy();
  expect(await cell(/^금요일 2교시 선택 A.*이동수업/)).toBeTruthy();
  expect(await cell(/^월요일 2교시 월과목.*바꿀 내 수업/)).toBeTruthy();
  expect(table.getAllByRole("button"), "바꿀 수 있는 수업만 누를 수 있다").toHaveLength(1);

  const send = screen.getByRole("button", { name: "요청하기" });
  await user.click(send);
  expect(screen.getByText("바꿀 수업을 골라 주세요.")).toBeTruthy();
  expect(screen.getByText("사유를 써 주세요.")).toBeTruthy();
  await user.click(table.getByRole("button", { name: "화요일 2교시 화과목 고르기" }));
  await user.type(screen.getByLabelText("사유"), "출장");
  await user.click(send);

  expect(await screen.findByText("김민수 선생님에게 교체를 요청했어요")).toBeTruthy();
  expect(calls).toEqual([
    [
      "/teacher/swaps",
      {
        blockId: "월",
        date: MONDAY,
        peerBlockId: "화",
        peerDate: "2027-03-09",
        reason: "출장",
      },
    ],
  ]);
  expect(await screen.findByRole("article", { name: /월과목.*교체 요청 중/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /교체 요청하기/ })).toBeNull();
});

test("받은 요청의 수를 메뉴에 보여주고, 수락하거나 이유를 적어 거절한다", async () => {
  mine = [swap("PEER_PENDING")];
  answer = () => swap("ADMIN_PENDING");
  const user = await openList();
  expect(screen.getByRole("button", { name: "수업 교체 답할 요청 1건" })).toBeTruthy();
  const received = within(screen.getByRole("region", { name: "받은 요청" }));
  await user.click(await received.findByRole("button", { name: /^김민수 화과목/ }));
  expect(detail().getByText(/3월 9일 화 2교시 → 3월 8일 월 2교시/)).toBeTruthy();
  await user.click(detail().getByRole("button", { name: "수락하기" }));
  expect(await screen.findByText("수락했어요. 관리자가 승인하면 시간표에 반영돼요")).toBeTruthy();
  expect(calls[0]).toEqual(["/teacher/swaps/w1/acceptance", undefined]);
  expect(await screen.findByRole("button", { name: "수업 교체" })).toBeTruthy();

  cleanup();
  mine = [swap("PEER_PENDING")];
  answer = () => swap("REJECTED", { note: "그날은 어려워요" });
  const again = await openList();
  await again.click(await screen.findByRole("button", { name: /^김민수 화과목/ }));
  await again.click(detail().getByRole("button", { name: "거절하기" }));
  const dialog = within(await screen.findByRole("dialog"));
  await again.type(dialog.getByLabelText("이유"), "그날은 어려워요");
  await again.click(dialog.getByRole("button", { name: "거절하기" }));
  expect(await screen.findByText("요청을 거절했어요")).toBeTruthy();
  expect(calls[1]).toEqual(["/teacher/swaps/w1/rejection", { note: "그날은 어려워요" }]);
  expect(await detail().findByText("그날은 어려워요")).toBeTruthy();
});

test("수락하는 사이에 시간표가 바뀌었으면 교체하지 못했다고 알린다", async () => {
  mine = [swap("PEER_PENDING")];
  answer = () => swap("CANCELLED", { note: "그사이 시간표가 바뀌어 반영하지 못했습니다." });
  const user = await openList();
  await user.click(await screen.findByRole("button", { name: /^김민수 화과목/ }));
  await user.click(detail().getByRole("button", { name: "수락하기" }));
  expect(await screen.findByText("그사이 시간표가 바뀌어서 교체하지 못했어요")).toBeTruthy();
});

test("보낸 요청은 반영되기 전까지 취소할 수 있다", async () => {
  mine = [swap("ADMIN_PENDING", { requester: LEE, peer: KIM })];
  answer = () => swap("CANCELLED", { requester: LEE, peer: KIM });
  const user = await openList();
  const sent = within(screen.getByRole("region", { name: "보낸 요청" }));
  await user.click(await sent.findByRole("button", { name: /^이서연 월과목/ }));
  await user.click(detail().getByRole("button", { name: "요청 취소" }));
  expect(await screen.findByText("요청을 취소했어요")).toBeTruthy();
  expect(calls[0]).toEqual(["/teacher/swaps/w1/withdrawal", undefined]);
  expect(detail().queryByRole("button")).toBeNull();
});

test("관리자는 승인하고, 반영한 교체를 수업 전까지 되돌린다", async () => {
  const other = { requester: KIM, peer: side("t3", "박지훈", "수", "2027-03-10") };
  every = [swap("ADMIN_PENDING", other)];
  answer = (action) => swap(action === "approval" ? "APPLIED" : "CANCELLED", other);
  const user = await openList("SCHOOL_ADMIN");
  expect(await screen.findByRole("button", { name: "수업 교체 답할 요청 1건" })).toBeTruthy();
  const waiting = within(screen.getByRole("region", { name: "승인할 요청" }));
  await user.click(await waiting.findByRole("button", { name: /^김민수 화과목/ }));
  await user.click(detail().getByRole("button", { name: "승인하기" }));
  expect(await screen.findByText("교체를 시간표에 반영했어요")).toBeTruthy();

  await user.click(await detail().findByRole("button", { name: "교체 되돌리기" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: "되돌리기" }));
  expect(await screen.findByText("교체를 되돌렸어요")).toBeTruthy();
  expect(calls.map(([path]) => path)).toEqual([
    "/teacher/admin/swaps/w1/approval",
    "/teacher/admin/swaps/w1/cancellation",
  ]);
});

test("5분마다 새 요청을 확인하고, 수업이 시작한 교체는 되돌릴 수 없다", async () => {
  const user = await openList("SCHOOL_ADMIN");
  expect(screen.getByRole("button", { name: "수업 교체" })).toBeTruthy();
  every = [swap("ADMIN_PENDING"), swap("APPLIED", { id: "w2", expiresAt: "2027-03-08T09:00:00" })];
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await screen.findByRole("button", { name: "수업 교체 답할 요청 1건" })).toBeTruthy();
  const rest = within(screen.getByRole("region", { name: "학교의 다른 교체" }));
  await user.click(rest.getByRole("button", { name: /^김민수 화과목/ }));
  expect(detail().getByText("반영됨")).toBeTruthy();
  expect(detail().queryByRole("button")).toBeNull();
});

test("휴대폰에서는 하루씩 보며 바꿀 수업을 고르고, 요청의 목록과 내용을 번갈아 본다", async () => {
  narrow = true;
  const user = show();
  await user.click(
    await screen.findByRole("button", { name: "월요일 2교시 월과목 교체 요청하기" }),
  );
  expect(await screen.findByText("바꿀 내 수업")).toBeTruthy();
  await user.click(screen.getByRole("tab", { name: "화요일" }));
  await user.click(await screen.findByRole("button", { name: "화요일 2교시 화과목 고르기" }));
  expect(screen.getByText(/3월 9일 화 2교시 화과목 \(김민수\)/)).toBeTruthy();
  await user.type(screen.getByLabelText("사유"), "출장");
  await user.click(screen.getByRole("button", { name: "요청하기" }));
  expect(await screen.findByText("교체 요청 중")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "수업 교체" }));
  expect(screen.queryByRole("region", { name: "교체 내용" })).toBeNull();
  await user.click(await screen.findByRole("button", { name: /상대 확인 대기.*이서연 월과목/ }));
  expect(detail().getByText("출장")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "보낸 요청" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "목록으로" }));
  expect(screen.getByRole("region", { name: "보낸 요청" })).toBeTruthy();
});
