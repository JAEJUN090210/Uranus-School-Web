import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => import("@/testing/navigation"));

import { type Call, DISCONNECTED, mockApi, Refusal } from "@uranus/shared/testing/api";
import {
  changeOf,
  closedDay,
  currentMonday,
  type Day,
  emptyReason,
  type Lesson,
  moveWeek,
  receivedAt,
  sheetOf,
  textOf,
  vacancies,
  weekLabel,
} from "@/shared/week";
import type { Directory } from "./data";
import type { Me } from "./me";
import { TeacherApp } from "./TeacherApp";

const ME: Me = {
  id: "1",
  loginId: "lee",
  name: "이서연",
  role: "TEACHER",
  mustChangePassword: false,
  school: { id: "s", name: "시험고", code: "CODE2345" },
};
const DIRECTORY: Directory = {
  teacherId: "t1",
  classes: [
    { grade: 1, number: 1 },
    { grade: 1, number: 2 },
  ],
  teachers: [{ id: "t1", name: "이서연" }],
  rooms: [{ id: "r1", name: "과학실" }],
  subjects: [],
};
const lesson = (part: Partial<Lesson> = {}): Lesson => ({
  id: "b1",
  lessonId: "l1",
  period: 1,
  length: 1,
  name: null,
  classes: ["1-1"],
  sections: [
    { subjectId: "k", subject: "국어", shortName: "국", room: "1-1 교실", teachers: ["이서연"] },
  ],
  ...part,
});
const PERIODS = [
  { startsAt: "09:00", endsAt: "09:50" },
  { startsAt: "10:00", endsAt: "10:50" },
  { startsAt: "11:00", endsAt: "11:50" },
];
const day = (date: string, part: Partial<Day> = {}): Day => ({
  date,
  inTerm: true,
  publishedAt: "2027-03-01T00:00:00Z",
  periods: PERIODS,
  lessons: [],
  ...part,
});
const weekFrom = (monday: string, first: Partial<Day> = {}): { days: Day[] } => ({
  days: [0, 1, 2, 3, 4].map((offset) => {
    const date = new Date(`${monday}T12:00:00`);
    date.setDate(date.getDate() + offset);
    return day(date.toLocaleDateString("sv-SE"), offset === 0 ? first : {});
  }),
});

/** 그 주의 내 대강. */
let substitutions: unknown[] = [];

let sent: string[];
let directory: Directory;

/** 경로에 맞는 응답을 준다. */
function serve(respond: (url: URL) => unknown, me: Me = ME) {
  mockApi(({ path }: Call) => {
    sent.push(path);
    const url = new URL(path, "http://web");
    if (url.pathname === "/teacher/me") return me;
    if (url.pathname === "/teacher/directory") return directory;
    if (url.pathname === "/teacher/substitutions") return substitutions;
    if (/\/(swaps|requests|makeups|notices|api-keys)$/.test(url.pathname)) return [];
    return respond(url);
  });
}

const show = () => {
  render(<TeacherApp />);
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  substitutions = [];
  sent = [];
  directory = DIRECTORY;
  localStorage.clear();
  window.history.replaceState(null, "", "/teacher");
  vi.useFakeTimers({ shouldAdvanceTime: true });
  // 월요일 1교시가 진행 중이다.
  vi.setSystemTime(new Date("2027-03-08T09:10:00"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("로그인하면 이번 주 본인 시간표를 보여주고 다른 주로 옮긴다", async () => {
  serve((url) => weekFrom(url.searchParams.get("date") ?? "", { lessons: [lesson()] }));
  const user = show();

  const table = await screen.findByRole("region", { name: "이서연 선생님 시간표" });
  const lessonCell = await within(table).findByRole("article", {
    name: "월요일 1교시 국어, 1-1, 1-1 교실",
  });
  expect(lessonCell.hasAttribute("data-changed")).toBe(false);
  expect(within(table).getByText("오늘")).toBeTruthy();
  expect((screen.getByRole("button", { name: "이번 주" }) as HTMLButtonElement).disabled).toBe(
    true,
  );

  await user.click(screen.getByRole("button", { name: "다음 주" }));
  expect(await screen.findByRole("heading", { name: "3월 15일 ~ 19일" })).toBeTruthy();
  expect(await within(table).findByRole("article")).toBeTruthy();
  expect(within(table).queryByText("오늘")).toBeNull();
  expect(sent).toContain("/teacher/timetable?date=2027-03-15");
  await user.click(screen.getByRole("button", { name: "이번 주" }));
  expect(await screen.findByRole("heading", { name: "3월 8일 ~ 12일" })).toBeTruthy();
});

test("학교 시간표에서 고른 것을 다음에도 보여준다", async () => {
  serve((url) => weekFrom(url.searchParams.get("date") ?? ""));
  const user = show();
  await user.click(await screen.findByRole("button", { name: "학교 시간표" }));
  expect(await screen.findByRole("region", { name: "1학년 1반 시간표" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "다음" }));
  expect(await screen.findByRole("region", { name: "1학년 2반 시간표" })).toBeTruthy();
  expect(sent).toContain("/teacher/timetable?grade=1&number=2&date=2027-03-08");

  await user.click(screen.getByRole("radio", { name: "교실" }));
  expect(await screen.findByRole("region", { name: "과학실 시간표" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "내 시간표" }));
  await user.click(screen.getByRole("button", { name: "학교 시간표" }));
  expect(await screen.findByRole("region", { name: "과학실 시간표" })).toBeTruthy();
});

test("5분마다 확인하고 바뀌면 알려준다", async () => {
  let current = weekFrom("2027-03-08", { lessons: [lesson()] });
  serve(() => current);
  show();
  await screen.findByRole("article");
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(screen.queryByText("시간표가 바뀌었어요")).toBeNull();

  current = weekFrom("2027-03-08", { lessons: [lesson({ period: 2 })] });
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await screen.findByText("시간표가 바뀌었어요")).toBeTruthy();
  expect(screen.getByRole("article", { name: /^월요일 2교시 국어/ })).toBeTruthy();
});

test("쓰는 도중 끊기면 받은 시각과 함께 마지막 시간표를 보여주고, 연결되면 알림을 없앤다", async () => {
  let online = true;
  serve((url) =>
    online
      ? weekFrom(url.searchParams.get("date") ?? "", { lessons: [lesson()] })
      : Promise.reject(DISCONNECTED),
  );
  const user = show();
  await screen.findByRole("article");
  online = false;
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await screen.findByText(/오전 9:10에 받은 시간표를 보여 드려요/)).toBeTruthy();
  expect(screen.getByRole("article")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "다음 주" }));
  expect(await screen.findByText(/받아 둔 적이 없어서/)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "이번 주" }));

  online = true;
  await act(() => vi.advanceTimersByTimeAsync(30 * 1000));
  expect(screen.queryByText(/연결이 끊겨서/)).toBeNull();
});

test("학기가 아니거나 공개 전이면 이유를 알려준다", async () => {
  serve((url) => ({
    days: weekFrom(url.searchParams.get("date") ?? "").days.map((item) => ({
      ...item,
      inTerm: false,
      publishedAt: null,
      periods: [],
    })),
  }));
  show();
  expect(await screen.findByText("학기가 아니에요.")).toBeTruthy();
  expect((screen.getByRole("button", { name: "인쇄" }) as HTMLButtonElement).disabled).toBe(true);
});

test("보고 있는 시간표를 인쇄한다", async () => {
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  serve((url) => weekFrom(url.searchParams.get("date") ?? "", { lessons: [lesson()] }));
  const user = show();
  await screen.findByRole("article");
  await user.click(screen.getByRole("button", { name: "인쇄" }));
  expect(print).toHaveBeenCalledOnce();
  expect(document.title).toBe("이서연 선생님 시간표 3월 8일 ~ 12일");
  window.dispatchEvent(new Event("afterprint"));
});

test("관리자에게는 PC 앱에서 할 일을 알려주고, 교사로 연결된 관리자에게만 내 시간표가 보인다", async () => {
  const admin: Me = { ...ME, role: "SCHOOL_ADMIN" };
  const menus = () =>
    within(screen.getByRole("navigation"))
      .getAllByRole("button")
      .map((item) => item.textContent);
  directory = { ...DIRECTORY, teacherId: null };
  serve(() => weekFrom("2027-03-08"), admin);
  show();
  expect(await screen.findByText(/PC의 교사용 앱에서 할 수 있어요/)).toBeTruthy();
  expect(menus()).toEqual(["학교 시간표", "교체·신청", "공지", "API 승인"]);

  cleanup();
  directory = DIRECTORY;
  show();
  expect(await screen.findByRole("button", { name: "내 시간표" })).toBeTruthy();
  expect(menus()).toEqual(["내 시간표", "학교 시간표", "교체·신청", "공지", "API 승인"]);
});

test("받은 시간표는 브라우저에 저장하지 않는다", async () => {
  serve((url) => weekFrom(url.searchParams.get("date") ?? "", { lessons: [lesson()] }));
  show();
  await screen.findByRole("article");
  expect(JSON.stringify({ ...localStorage })).not.toContain("이서연");
  expect(Object.keys(localStorage)).toEqual([]);
});

test("로그인 유지를 끄면 학교 코드도 남기지 않고, 켜면 다음에 채워 둔다", async () => {
  let signedIn = false;
  const logins: unknown[] = [];
  mockApi(({ path, body }) => {
    if (path === "/teacher/login") {
      logins.push(body);
      signedIn = true;
      return { mustChangePassword: false };
    }
    if (path === "/teacher/logout") {
      signedIn = false;
      return null;
    }
    if (!signedIn) throw new Refusal(401, "SESSION_EXPIRED");
    if (path === "/teacher/me") return ME;
    if (path === "/teacher/directory") return DIRECTORY;
    return path.startsWith("/teacher/timetable") ? weekFrom("2027-03-08") : [];
  });
  const user = show();
  const signIn = async () => {
    await user.type(screen.getByLabelText("아이디"), "lee");
    await user.type(screen.getByLabelText("비밀번호"), "Teacher-pass-1");
    await user.click(screen.getByRole("button", { name: "로그인" }));
    await user.click(await screen.findByRole("button", { name: "로그아웃" }));
  };
  await user.type(await screen.findByLabelText("학교 코드"), "code2345");
  await user.click(screen.getByRole("checkbox", { name: "로그인 유지" }));
  await signIn();
  expect(((await screen.findByLabelText("학교 코드")) as HTMLInputElement).value).toBe("");

  await user.type(screen.getByLabelText("학교 코드"), "code2345");
  await signIn();
  expect(((await screen.findByLabelText("학교 코드")) as HTMLInputElement).value).toBe("CODE2345");
  expect(logins).toEqual(
    [false, true].map((keep) => ({
      schoolCode: "CODE2345",
      loginId: "lee",
      password: "Teacher-pass-1",
      keep,
    })),
  );
});

test("주말에는 다음 주를 보여주고 달이 바뀌는 주를 알맞게 적는다", () => {
  const monday = (date: string) => currentMonday(new Date(`${date}T10:00:00`));
  expect(["2027-03-08", "2027-03-12", "2027-03-13", "2027-03-14"].map(monday)).toEqual([
    "2027-03-08",
    "2027-03-08",
    "2027-03-15",
    "2027-03-15",
  ]);
  expect(moveWeek("2027-12-27", 1)).toBe("2028-01-03");
  expect(weekLabel("2027-03-08")).toBe("3월 8일 ~ 12일");
  expect(weekLabel("2027-03-29")).toBe("3월 29일 ~ 4월 2일");
});

test("보는 대상에 맞는 내용을 적는다", () => {
  const moving = lesson({
    name: "선택 A",
    classes: ["2-1", "2-2"],
    sections: [
      {
        subjectId: "p",
        subject: "물리학",
        shortName: "물리",
        room: "과학실",
        teachers: ["한소희"],
      },
      { subjectId: "e", subject: "경제", shortName: "경제", room: null, teachers: ["정다은"] },
    ],
  });
  expect(textOf(moving, "class")).toEqual({ title: "선택 A", lines: ["물리학, 경제"] });
  expect(textOf(lesson(), "class")).toEqual({ title: "국어", lines: ["이서연", "1-1 교실"] });
  expect(textOf(lesson(), "room")).toEqual({ title: "국어", lines: ["1-1", "이서연"] });
  expect(emptyReason(day("2027-03-08", { publishedAt: null }))).toBe("아직 공개된 시간표가 없어요");
  expect(emptyReason(day("2027-03-08"))).toBeUndefined();
});

test("인쇄할 표를 만들고 받은 시각을 적는다", () => {
  const sheet = sheetOf(
    weekFrom("2027-03-08", { lessons: [lesson({ period: 2, length: 2 })] }),
    "teacher",
    "이서연 선생님 시간표",
  );
  expect(sheet.rows[1]?.days[0]).toEqual({
    span: 2,
    lessons: [{ title: "국어", lines: ["1-1", "1-1 교실"] }],
  });
  expect(sheet.rows[2]?.days[0], "이어지는 교시").toBeNull();
  const now = new Date("2027-03-08T15:00:00");
  expect(receivedAt(new Date("2027-03-08T09:05:00").getTime(), now)).toBe("오전 9:05");
  expect(receivedAt(new Date("2027-03-07T18:30:00").getTime(), now)).toBe("3월 7일 오후 6:30");
});

const changed = (part: Partial<Lesson>, original: string[] | null = null) =>
  lesson({
    ...part,
    sections: [
      {
        subjectId: "s",
        subject: "과학",
        shortName: "과",
        room: "과학실",
        teachers: ["김민수"],
        originalTeachers: original,
      },
    ],
  });

test("그 날만 바뀐 수업과 옮겨 가서 빈 자리를 알려준다", async () => {
  substitutions = [
    {
      id: "s1",
      blockId: "b1",
      date: "2027-03-08",
      period: 2,
      length: 1,
      classes: ["1-1"],
      lesson: "국어",
      teacher: { id: "t1", name: "이서연" },
      substitute: { id: "t2", name: "김민수" },
      reason: "출장",
    },
  ];
  serve(() =>
    weekFrom("2027-03-08", {
      lessons: [changed({ id: "b2", movedFrom: { date: "2027-03-09", period: 1 } })],
      removed: [
        lesson({ period: 2 }),
        lesson({ id: "b3", period: 3, movedTo: { date: "2027-04-02", period: 1 } }),
      ],
    }),
  );
  show();
  const table = await screen.findByRole("region", { name: "이서연 선생님 시간표" });
  const moved = await within(table).findByRole("article", {
    name: "월요일 1교시 과학, 1-1, 과학실, 교체, 9일 1교시에서 옮김",
  });
  expect(moved.hasAttribute("data-changed"), "바뀐 수업은 눈에 띄게 한다").toBe(true);
  expect(within(table).getByText("이서연 대강")).toBeTruthy();
  expect(within(table).getByText("4월 2일 1교시로 옮김")).toBeTruthy();
  const mine = await screen.findByRole("region", { name: "이번 주 대강" });
  expect(mine.textContent).toContain("3월 8일 월 2교시1-1 국어이서연 → 김민수출장");
});

test("학급 시간표에는 그 자리에 원래 있던 수업을, 대강에는 원래 교사를 적는다", () => {
  const moved = changed({ movedFrom: { date: "2027-03-09", period: 1 } });
  const today = day("2027-03-08", {
    lessons: [moved],
    removed: [lesson({ movedTo: { date: "2027-03-09", period: 1 } })],
  });
  expect(changeOf(today, moved, "class")).toEqual({ label: "교체", note: "원래 국어" });
  expect(vacancies(today, "class"), "다른 수업이 있는 자리").toEqual([]);
  expect(changeOf(today, lesson(), "class")).toBeUndefined();
  expect(changeOf(today, changed({}, ["이서연"]), "class")).toEqual({
    label: "대강",
    note: "원래 이서연",
  });
  expect(changeOf(today, changed({}, []), "class"), "이름을 숨기는 학교").toEqual({
    label: "대강",
    note: "",
  });
  const both = changed({ movedFrom: { date: "2027-03-09", period: 1 } }, ["박지훈"]);
  expect(changeOf(today, both, "class")?.label).toBe("교체·대강");
  // 학생에게는 모두 교체라고만 알린다.
  expect(changeOf(today, moved, "student")).toEqual({ label: "교체", note: "" });
  expect(changeOf(today, both, "student")).toEqual({ label: "교체", note: "" });
});

test("바뀐 내용을 종이에도 적고, 하지 않는 수업은 여러 교시여도 한 칸으로 둔다", () => {
  const week = weekFrom("2027-03-08", {
    lessons: [changed({}, ["이서연"])],
    removed: [lesson({ period: 2, length: 2, movedTo: { date: "2027-03-10", period: 2 } })],
  });
  const rows = sheetOf(week, "class", "시간표").rows.map((row) => row.days[0]);
  expect(rows).toEqual([
    { span: 1, lessons: [{ title: "과학", lines: ["김민수 · 과학실", "대강 · 원래 이서연"] }] },
    { span: 2, lessons: [{ title: "", lines: ["국어", "10일 2교시로 옮김"] }] },
    null,
  ]);
});

test("보강과 삭제한 수업을 표시하고, 학생에게는 자세히 적지 않는다", () => {
  const extra = lesson({ period: 3, makeup: true });
  const closed = lesson({ closure: { reason: "체육대회" } });
  const today = day("2027-03-08", { lessons: [extra], removed: [closed] });
  expect(changeOf(today, extra, "class")).toEqual({ label: "보강", note: "" });
  expect(changeOf(today, extra, "student")).toEqual({ label: "교체", note: "" });
  expect(vacancies(today, "teacher")[0]).toMatchObject({
    title: "국어 1-1",
    note: "수업 없음 · 체육대회",
  });
  const hidden = day("2027-03-08", { removed: [{ ...closed, closure: { reason: null } }] });
  expect(vacancies(hidden, "student")[0]).toMatchObject({ title: "수업 없음", note: "" });
  const long = day("2027-03-08", {
    lessons: [lesson({ period: 2, makeup: true })],
    removed: [{ ...closed, period: 1, length: 3 }],
  });
  expect(
    vacancies(long, "class").map((item) => [item.lesson.period, item.lesson.length]),
    "보강이 들어온 교시만 빠진다",
  ).toEqual([
    [1, 1],
    [3, 1],
  ]);
  expect(closedDay(today, "class"), "보강이 있는 날").toBeUndefined();
  expect(closedDay(hidden, "student")).toBe("수업 없음");
});
