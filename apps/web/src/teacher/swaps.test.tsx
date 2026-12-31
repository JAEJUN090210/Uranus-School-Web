import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => import("@/testing/navigation"));

import { mockApi } from "@uranus/shared/testing/api";
import { addDays, type Day, type Lesson } from "@/shared/week";
import type { Me } from "./me";
import type { ChangeRequest } from "./requests";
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
const weekOf = (lessons: Lesson[], monday: string): { days: Day[] } => ({
  days: [0, 1, 2, 3, 4].map((index) => ({
    date: addDays(monday, index),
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

/** 이서연이 월요일 2교시를 김민수에게 부탁하거나, 화요일 1교시에 보강한다. */
const changeRequest = (
  kind: ChangeRequest["kind"],
  part: Partial<ChangeRequest> = {},
): ChangeRequest => ({
  id: `r-${kind}`,
  kind,
  status: kind === "MAKEUP" ? "ADMIN_PENDING" : "PEER_PENDING",
  requester: { id: "t1", name: "이서연" },
  substitute: kind === "MAKEUP" ? null : { id: "t2", name: "김민수" },
  date: kind === "MAKEUP" ? "2027-03-09" : MONDAY,
  period: kind === "MAKEUP" ? 1 : 2,
  length: 1,
  classes: ["1-1"],
  lesson: "국어",
  room: null,
  reason: "학회",
  note: null,
  createdAt: "2027-03-08T00:00:00Z",
  expiresAt: "2027-03-08T10:00:00",
  ...part,
});

let signedInAs: Me["role"];
let narrow: boolean;
let mine: Swap[];
let every: Swap[];
let options: Option[];
let requests: ChangeRequest[];
let everyRequest: ChangeRequest[];
let calls: [string, unknown][];
/** 요청에 답하는 방법. 받은 요청의 상태를 바꾼다. */
let answer: (action: string) => Swap;
let requestAnswer: (action: string, kind: ChangeRequest["kind"]) => ChangeRequest;

let classWeek: Lesson[];
beforeEach(() => {
  localStorage.clear();
  classWeek = CLASS_WEEK;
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
  requests = [];
  everyRequest = [];
  options = [
    option("화", "2027-03-09", "김민수"),
    option("수", "2027-03-10", "박지훈", { problem: "PEER_BUSY" }),
  ];
  answer = () => swap("APPLIED");
  requestAnswer = (_action, kind) => changeRequest(kind);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(`${MONDAY}T09:10:00`));
  mockApi(({ method, path, body }) => {
    if (path === "/teacher/me") return me(signedInAs);
    if (method === "POST") {
      calls.push([path, body]);
      if (path.includes("/requests")) {
        const kind = path.endsWith("makeup") ? "MAKEUP" : "SUBSTITUTION";
        const saved = requestAnswer(path.slice(path.lastIndexOf("/") + 1), kind);
        requests = [saved];
        everyRequest = everyRequest.length > 0 ? [saved] : [];
        return saved;
      }
      const saved =
        path === "/teacher/swaps"
          ? swap("PEER_PENDING", { requester: LEE, peer: KIM })
          : answer(path.slice(path.lastIndexOf("/") + 1));
      mine = [saved];
      every = every.length > 0 ? [saved] : [];
      return saved;
    }
    if (path === "/teacher/directory") {
      return {
        teacherId: "t1",
        classes: [
          { grade: 1, number: 1 },
          { grade: 1, number: 2 },
        ],
        teachers: [
          { id: "t1", name: "이서연" },
          { id: "t2", name: "김민수" },
        ],
        rooms: [],
        subjects: [{ id: "k", name: "국어" }],
      };
    }
    if (path.startsWith("/teacher/swaps/options")) return options;
    if (path === "/teacher/swaps") return mine;
    if (path === "/teacher/requests") return requests;
    if (path === "/teacher/admin/requests") return everyRequest;
    if (path === "/teacher/admin/swaps") return every;
    if (path.startsWith("/teacher/timetable")) {
      const monday = new URL(path, "http://s").searchParams.get("date") ?? MONDAY;
      return weekOf(path.includes("grade=") ? classWeek : CLASS_WEEK.slice(0, 1), monday);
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
const detail = () => within(screen.getByRole("region", { name: "요청 내용" }));
const openList = async (role?: Me["role"]) => {
  const user = show(role);
  await user.click(await screen.findByRole("button", { name: /^교체·신청/ }));
  return user;
};

test("보강 수업은 바꿀 수 없다고 알려준다", async () => {
  classWeek = [...CLASS_WEEK.slice(0, 2), lesson("수", "박지훈", { makeup: true })];
  const user = show();
  await user.click(await screen.findByRole("button", { name: "월요일 2교시 월과목 바꾸기" }));
  options = [];
  await user.click(await screen.findByRole("button", { name: "다른 선생님과 교체" }));
  const row = await screen.findByRole("article", { name: /^수요일 2교시 수과목/ });
  expect(row.getAttribute("aria-label")).toMatch(/보강, 교체할 수 없어요$/);
});

test("내 수업을 누르고 바꿀 수업을 골라 요청한다", async () => {
  const user = show();
  await user.click(await screen.findByRole("button", { name: "월요일 2교시 월과목 바꾸기" }));
  await user.click(await screen.findByRole("button", { name: "다른 선생님과 교체" }));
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
  expect(screen.queryByRole("button", { name: /월과목 바꾸기/ })).toBeNull();
});

test("받은 요청의 수를 메뉴에 보여주고, 수락하거나 이유를 적어 거절한다", async () => {
  mine = [swap("PEER_PENDING")];
  answer = () => swap("ADMIN_PENDING");
  const user = await openList();
  expect(screen.getByRole("button", { name: "교체·신청 답할 요청 1건" })).toBeTruthy();
  const received = within(screen.getByRole("region", { name: "받은 요청" }));
  await user.click(await received.findByRole("button", { name: /^김민수 화과목/ }));
  expect(detail().getByText(/3월 9일 화 2교시 → 3월 8일 월 2교시/)).toBeTruthy();
  await user.click(detail().getByRole("button", { name: "수락하기" }));
  expect(await screen.findByText("수락했어요. 관리자가 승인하면 시간표에 반영돼요")).toBeTruthy();
  expect(calls[0]).toEqual(["/teacher/swaps/w1/acceptance", undefined]);
  expect(await screen.findByRole("button", { name: "교체·신청" })).toBeTruthy();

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
  expect(await screen.findByRole("button", { name: "교체·신청 답할 요청 1건" })).toBeTruthy();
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
  expect(screen.getByRole("button", { name: "교체·신청" })).toBeTruthy();
  every = [swap("ADMIN_PENDING"), swap("APPLIED", { id: "w2", expiresAt: "2027-03-08T09:00:00" })];
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await screen.findByRole("button", { name: "교체·신청 답할 요청 1건" })).toBeTruthy();
  const rest = within(screen.getByRole("region", { name: "학교의 다른 요청" }));
  await user.click(rest.getByRole("button", { name: /^김민수 화과목/ }));
  expect(detail().getByText("반영됨")).toBeTruthy();
  expect(detail().queryByRole("button")).toBeNull();
});

test("휴대폰에서는 하루씩 보며 바꿀 수업을 고르고, 요청의 목록과 내용을 번갈아 본다", async () => {
  narrow = true;
  const user = show();
  await user.click(await screen.findByRole("button", { name: "월요일 2교시 월과목 바꾸기" }));
  await user.click(await screen.findByRole("button", { name: "다른 선생님과 교체" }));
  expect(await screen.findByText("바꿀 내 수업")).toBeTruthy();
  await user.click(screen.getByRole("tab", { name: "화요일" }));
  await user.click(await screen.findByRole("button", { name: "화요일 2교시 화과목 고르기" }));
  expect(screen.getByText(/3월 9일 화 2교시 화과목 \(김민수\)/)).toBeTruthy();
  await user.type(screen.getByLabelText("사유"), "출장");
  await user.click(screen.getByRole("button", { name: "요청하기" }));
  expect(await screen.findByText("교체 요청 중")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "교체·신청" }));
  expect(screen.queryByRole("region", { name: "요청 내용" })).toBeNull();
  await user.click(await screen.findByRole("button", { name: /상대 확인 대기.*이서연 월과목/ }));
  expect(detail().getByText("출장")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "보낸 요청" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "목록으로" }));
  expect(screen.getByRole("region", { name: "보낸 요청" })).toBeTruthy();
});

const choose = async (user: ReturnType<typeof show>, label: string, option: string) => {
  const trigger = screen.getByRole("combobox", { name: label });
  await user.click(trigger);
  const list = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
  await user.click(within(list as HTMLElement).getByRole("option", { name: option }));
};

test("내 수업을 누르고 대신할 교사와 사유를 정해 대강을 부탁한다", async () => {
  const user = show();
  await user.click(await screen.findByRole("button", { name: "월요일 2교시 월과목 바꾸기" }));
  await user.click(await screen.findByRole("button", { name: "다른 선생님에게 대강 부탁" }));
  await user.click(screen.getByRole("button", { name: "신청하기" }));
  expect(screen.getByText("대신할 교사를 골라 주세요.")).toBeTruthy();
  expect(screen.getByText("사유를 써 주세요.")).toBeTruthy();
  await choose(user, "대신할 교사", "김민수");
  await user.type(screen.getByLabelText("사유"), "학회");
  await user.click(screen.getByRole("button", { name: "신청하기" }));
  expect(await screen.findByText("김민수 선생님에게 대강을 부탁했어요")).toBeTruthy();
  expect(calls).toEqual([
    [
      "/teacher/requests/substitution",
      { blockId: "월", date: MONDAY, substituteId: "t2", reason: "학회" },
    ],
  ]);
  expect(await screen.findByRole("article", { name: /월과목.*대강 신청 중/ })).toBeTruthy();
});

test("빈칸을 누르고 반의 시간표를 보면서 보강을 신청한다", async () => {
  requestAnswer = () => changeRequest("MAKEUP", { date: "2027-03-16" });
  const user = show();
  await user.click(await screen.findByRole("button", { name: "다음 주" }));
  await user.click(await screen.findByRole("button", { name: "화요일 1교시 보강 신청하기" }));
  const form = within(await screen.findByRole("region", { name: "보강 신청" }));
  await user.click(form.getByRole("button", { name: "신청하기" }));
  expect(form.getByText("날짜, 학급, 과목, 교시를 골라 주세요.")).toBeTruthy();
  await choose(user, "학급", "1-1");
  const table = within(screen.getByRole("region", { name: "학급 시간표" }));
  expect(await table.findByRole("article", { name: /화과목/ })).toBeTruthy();
  await choose(user, "과목", "국어");
  await user.type(form.getByLabelText("사유"), "진도 보충");
  await user.click(form.getByRole("button", { name: "신청하기" }));
  expect(
    await screen.findByText("보강을 신청했어요. 관리자가 승인하면 시간표에 반영돼요"),
  ).toBeTruthy();
  expect(calls).toEqual([
    [
      "/teacher/requests/makeup",
      {
        date: "2027-03-16",
        period: 1,
        length: 1,
        grade: 1,
        number: 1,
        subjectId: "k",
        roomId: null,
        reason: "진도 보충",
      },
    ],
  ]);
  expect(await screen.findByText("보강 신청 중")).toBeTruthy();
  expect(
    screen.getByRole("heading", { name: "3월 15일 ~ 19일" }),
    "보던 주로 돌아온다",
  ).toBeTruthy();
});

test("부탁받은 대강을 수락하고, 관리자는 보강 신청을 승인하거나 반려한다", async () => {
  const toMe = {
    requester: { id: "t2", name: "김민수" },
    substitute: { id: "t1", name: "이서연" },
  };
  requests = [changeRequest("SUBSTITUTION", toMe)];
  requestAnswer = (_action, kind) => changeRequest(kind, { ...toMe, status: "ADMIN_PENDING" });
  const user = await openList();
  expect(screen.getByRole("button", { name: "교체·신청 답할 요청 1건" })).toBeTruthy();
  await user.click(await screen.findByRole("button", { name: /^김민수 국어/ }));
  expect(detail().getByRole("heading", { name: "대강 내용" })).toBeTruthy();
  await user.click(detail().getByRole("button", { name: "수락하기" }));
  expect(await screen.findByText("수락했어요. 관리자가 승인하면 시간표에 반영돼요")).toBeTruthy();
  expect(calls[0]?.[0]).toBe("/teacher/requests/r-SUBSTITUTION/acceptance");

  cleanup();
  requests = [];
  everyRequest = [changeRequest("MAKEUP")];
  requestAnswer = () => changeRequest("MAKEUP", { status: "APPLIED" });
  const admin = await openList("SCHOOL_ADMIN");
  const waiting = within(await screen.findByRole("region", { name: "승인할 요청" }));
  await admin.click(await waiting.findByRole("button", { name: /^이서연 국어/ }));
  expect(detail().getByText("정하지 않음")).toBeTruthy();
  await admin.click(detail().getByRole("button", { name: "승인하기" }));
  expect(await screen.findByText("보강을 시간표에 반영했어요")).toBeTruthy();
  expect(calls[1]?.[0]).toBe("/teacher/admin/requests/r-MAKEUP/approval");
  expect(detail().queryByRole("button"), "대강과 보강은 각 메뉴에서 취소한다").toBeNull();
});

test("휴대폰에서도 빈 교시를 눌러 보강을 신청하고, 뒤로 가기로 시간표에 돌아온다", async () => {
  narrow = true;
  const user = show();
  await user.click(await screen.findByRole("tab", { name: "화요일" }));
  await user.click(await screen.findByRole("button", { name: "화요일 1교시 보강 신청하기" }));
  expect(await screen.findByRole("region", { name: "보강 신청" })).toBeTruthy();
  act(() => window.history.back());
  expect(await screen.findByRole("button", { name: "화요일 2교시 보강 신청하기" })).toBeTruthy();
  expect(screen.queryByRole("region", { name: "보강 신청" })).toBeNull();
});
