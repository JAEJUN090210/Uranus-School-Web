import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => import("@/testing/navigation"));

import type { Notice } from "@/shared/notices";
import type { Lesson, Week } from "@/shared/week";
import { applyChoices, checkChoices, groupsOf } from "./choices";
import { forgetAll, profileStore } from "./profile";
import { StudentApp } from "./StudentApp";

const SCHOOL = {
  name: "시험고",
  classes: [
    { grade: 1, number: 1 },
    { grade: 2, number: 1 },
  ],
};
const section = (subjectId: string, subject: string, teacher = "이*연") => ({
  subjectId,
  subject,
  shortName: subject.slice(0, 1),
  room: null,
  teachers: [teacher],
});
const plain: Lesson = {
  id: "b1",
  lessonId: "l1",
  period: 1,
  length: 2,
  name: null,
  classes: ["2-1"],
  sections: [section("k", "국어")],
};
const moving: Lesson = {
  id: "b2",
  lessonId: "l2",
  period: 3,
  length: 1,
  name: "선택 A",
  classes: ["2-1", "2-2"],
  sections: [section("p", "물리학", "한*희"), section("e", "경제", "정*은")],
};
const weekOf = (lessons: Lesson[] = [plain, moving], monday = "2027-03-08"): Week => ({
  days: [0, 1, 2, 3, 4].map((offset) => {
    const date = new Date(`${monday}T12:00:00`);
    date.setDate(date.getDate() + offset);
    return {
      date: date.toLocaleDateString("sv-SE"),
      inTerm: true,
      publishedAt: "2027-03-01T00:00:00Z",
      periods: ["09:00", "10:00", "11:00"].map((startsAt) => ({
        startsAt,
        endsAt: startsAt.replace(":00", ":50"),
      })),
      lessons: offset === 0 ? lessons : [],
    };
  }),
});

/** 지금 맞는 학교 코드와 시간표. 테스트에서 바꾼다. */
let server: { code: string; week: Week; online: boolean; notices: Notice[] };
/** 웹 서버에 보낸 요청. */
let sent: string[];
let narrow = false;

const show = () => {
  render(<StudentApp />);
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
};
const button = (name: string) => screen.findByRole("button", { name });
const setUp = async () => {
  const user = show();
  await user.type(await screen.findByLabelText("학교 코드"), "code2345");
  await user.click(await button("다음"));
  await user.click(await screen.findByRole("checkbox", { name: "2학년 1반" }));
  await user.click(await button("다음"));
  return user;
};

beforeEach(() => {
  localStorage.clear();
  narrow = false;
  server = { code: "CODE2345", week: weekOf(), online: true, notices: [] };
  sent = [];
  window.history.replaceState(null, "", "/");
  vi.stubGlobal("matchMedia", () => ({
    matches: narrow,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace("/api/student", "");
    sent.push(path);
    if (!server.online) return Response.json({ code: "SERVER_UNAVAILABLE" }, { status: 502 });
    if (new Headers(init.headers).get("x-school-code") !== server.code) {
      return Response.json({ code: "SCHOOL_CODE_NOT_FOUND" }, { status: 404 });
    }
    if (path.startsWith("/notices")) return Response.json(server.notices);
    return Response.json(path === "/school" ? SCHOOL : server.week);
  });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  // 월요일 1교시가 진행 중이다.
  vi.setSystemTime(new Date("2027-03-08T09:10:00"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("학교 코드, 반, 이동수업을 정하면 고른 과목으로 시간표를 보여주고 다음에는 바로 보여준다", async () => {
  const user = await setUp();
  const start = (await button("시간표 보기")) as HTMLButtonElement;
  expect(start.disabled).toBe(true);
  await user.click(screen.getByRole("checkbox", { name: /선택 A 경제/ }));
  await user.click(start);

  const table = await screen.findByRole("region", { name: "2학년 1반 시간표" });
  expect(
    await within(table).findByRole("article", { name: "월요일 3교시 경제, 정*은" }),
  ).toBeTruthy();
  expect(within(table).queryByText("선택 A")).toBeNull();
  expect(profileStore.load()).toEqual({
    code: "CODE2345",
    school: "시험고",
    grade: 2,
    number: 1,
    choices: { l2: { key: "e:0", label: "경제" } },
  });

  cleanup();
  show();
  expect(await screen.findByRole("heading", { name: "2학년 1반" })).toBeTruthy();
});

test("코드가 비었거나 틀리면 이유를 알려준다", async () => {
  const user = show();
  await user.click(await button("다음"));
  expect(screen.getByText("학교 코드를 입력해 주세요.")).toBeTruthy();
  await user.type(screen.getByLabelText("학교 코드"), "wrong-23");
  expect((screen.getByLabelText("학교 코드") as HTMLInputElement).value).toBe("WRONG23");
  await user.click(await button("다음"));
  expect(await screen.findByText(/없는 학교 코드예요/)).toBeTruthy();
});

test("이동수업은 나중에 고를 수 있고, 고르기 전에는 과목을 모두 보여준다", async () => {
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  expect(
    await screen.findByRole("article", { name: "월요일 3교시 선택 A, 물리학, 경제" }),
  ).toBeTruthy();
  await user.click(await button("고르기"));
  await user.click(await screen.findByRole("checkbox", { name: /선택 A 물리학/ }));
  await user.click(await button("시간표 보기"));
  expect(await screen.findByRole("article", { name: "월요일 3교시 물리학, 한*희" })).toBeTruthy();
  expect(screen.queryByText(/아직 고르지 않았어요/)).toBeNull();
});

test("고른 과목이 새 시간표에서 없어지면 그 묶음만 다시 고르게 한다", async () => {
  const user = await setUp();
  await user.click(await screen.findByRole("checkbox", { name: /선택 A 경제/ }));
  await user.click(await button("시간표 보기"));
  await screen.findByRole("article", { name: /경제/ });

  const changed = { ...moving, sections: [section("p", "물리학"), section("h", "역사")] };
  const other = { ...moving, id: "b3", lessonId: "l3", name: "선택 B", period: 2 };
  server.week = weekOf([changed, other]);
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await screen.findByText(/선택 A의 경제 수업이 새 시간표에 없어요/)).toBeTruthy();
  await user.click(await button("다시 고르기"));
  expect(screen.queryByText("선택 B")).toBeNull();
  await user.click(await screen.findByRole("checkbox", { name: /선택 A 역사/ }));
  await user.click(await button("시간표 보기"));
  expect(await screen.findByRole("article", { name: /역사/ })).toBeTruthy();
});

test("학교가 코드를 바꾸면 받아 둔 시간표를 보여주고, 새 코드를 넣으면 반과 과목이 그대로다", async () => {
  const user = await setUp();
  await user.click(await screen.findByRole("checkbox", { name: /선택 A 경제/ }));
  await user.click(await button("시간표 보기"));
  await screen.findByRole("article", { name: /경제/ });

  server.code = "NEWCODE2";
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await screen.findByText(/학교 코드가 바뀌었어요/)).toBeTruthy();
  expect(screen.getByRole("article", { name: /경제/ })).toBeTruthy();
  const count = sent.length;
  await act(() => vi.advanceTimersByTimeAsync(20 * 60 * 1000));
  expect(sent.length, "예전 코드로 계속 묻지 않는다").toBe(count);

  await user.click(await button("새 코드 입력하기"));
  const field = await screen.findByLabelText("학교 코드");
  await user.clear(field);
  await user.type(field, "NEWCODE2");
  await user.click(await button("다음"));
  expect(await screen.findByRole("article", { name: /경제/ })).toBeTruthy();
  expect(screen.queryByText(/학교 코드가 바뀌었어요/)).toBeNull();
});

test("연결이 끊겨도 받아 둔 시간표를 보여준다", async () => {
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  await screen.findByRole("article", { name: /국어/ });
  cleanup();
  server.online = false;
  show();
  expect(await screen.findByText(/연결이 끊겨서 오전 9:10에 받은/)).toBeTruthy();
  expect(screen.getByRole("article", { name: /국어/ })).toBeTruthy();
});

test("컴퓨터 시계가 뒤로 맞춰져도 열 때 새 시간표를 확인한다", async () => {
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  await screen.findByRole("article", { name: /국어/ });
  cleanup();
  vi.setSystemTime(new Date("2027-03-08T08:00:00"));
  server.week = weekOf([{ ...plain, sections: [section("m", "수학")] }]);
  show();
  expect(await screen.findByRole("article", { name: /수학/ })).toBeTruthy();
});

test("반을 바꾸면 고른 과목과 받아 둔 시간표를 지우고, 취소하면 그대로 둔다", async () => {
  const user = await setUp();
  await user.click(await screen.findByRole("checkbox", { name: /선택 A 경제/ }));
  await user.click(await button("시간표 보기"));
  await user.click(await button("바꾸기"));
  await user.click(await button("학교 바꾸기"));
  await user.click(await button("취소"));
  expect(await screen.findByRole("heading", { name: "2학년 1반" })).toBeTruthy();

  await user.click(await button("바꾸기"));
  await user.click(await button("반 바꾸기"));
  server.week = weekOf([plain]);
  await user.click(await screen.findByRole("checkbox", { name: "1학년 1반" }));
  await user.click(await button("다음"));
  expect(await screen.findByRole("heading", { name: "1학년 1반" })).toBeTruthy();
  expect(profileStore.load()?.choices).toEqual({});
  await waitFor(() =>
    expect(Object.keys(localStorage).filter((key) => key.includes("grade=2"))).toEqual([]),
  );
});

test("창이 좁으면 하루씩 보여주고 요일을 눌러 옮긴다", async () => {
  narrow = true;
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  const table = await screen.findByRole("region", { name: "2학년 1반 시간표" });
  const first = (await within(table).findAllByRole("listitem"))[0];
  expect(first?.textContent).toBe("1~2교시09:00 ~ 10:50국어이*연");
  await user.click(within(table).getByRole("tab", { name: "화요일" }));
  expect(within(table).getAllByText("수업 없음")).toHaveLength(3);
});

test("수업이 없는 날과 시간을 알려주되 무엇이 없어졌는지는 적지 않고, 보강은 교체로 표시한다", async () => {
  narrow = true;
  const [monday, tuesday] = server.week.days;
  if (!monday || !tuesday) throw new Error("요일이 없다");
  const closure = { reason: null };
  monday.lessons = [{ ...plain, period: 3, length: 1, makeup: true }];
  monday.removed = [{ ...plain, closure }];
  tuesday.removed = [
    { ...plain, closure },
    { ...moving, closure },
  ];
  const user = await setUp();
  const items = await screen.findAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual([
    expect.stringMatching(/^1교시.*수업 없음$/),
    expect.stringMatching(/^2교시.*수업 없음$/),
    expect.stringMatching(/^3교시.*국어교체이\*연$/),
  ]);
  await user.click(screen.getByRole("tab", { name: "화요일" }));
  expect(await within(screen.getByRole("main")).findByText("수업 없음")).toBeTruthy();
  expect(screen.queryAllByRole("listitem")).toHaveLength(0);
});

test("고른 과목이 반영된 시간표를 인쇄한다", async () => {
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  const user = await setUp();
  await user.click(await screen.findByRole("checkbox", { name: /선택 A 경제/ }));
  await user.click(await button("시간표 보기"));
  await screen.findByRole("article", { name: /경제/ });
  await user.click(await button("인쇄"));
  expect(print).toHaveBeenCalledOnce();
  const paper = document.querySelector("[data-print]") as HTMLElement;
  expect(paper.textContent).toContain("경제");
  expect(paper.textContent).not.toContain("선택 A");
  window.dispatchEvent(new Event("afterprint"));
});

test("같은 과목의 분반이 둘이면 몇 번째인지로 구분한다", () => {
  const week = weekOf([
    { ...moving, sections: [section("g", "영어", "박*훈"), section("g", "영어", "배*아")] },
  ]);
  const groups = groupsOf(week);
  expect(groups[0]?.sections.map(({ key }) => key)).toEqual(["g:0", "g:1"]);
  const choices = { l2: { key: "g:1", label: "영어" } };
  expect(applyChoices(week, choices).days[0]?.lessons[0]?.sections[0]?.teachers).toEqual(["배*아"]);
  expect(checkChoices(groups, choices)).toEqual({ missing: [], lost: [] });
  expect(checkChoices(groups, {}).missing).toHaveLength(1);
  expect(checkChoices(groups, { l2: { key: "x:0", label: "화학" } }).lost).toHaveLength(1);
});

const notice = (id: string, part: Partial<Notice> = {}): Notice => ({
  id,
  title: `${id} 안내`,
  body: "내용",
  author: "이*연",
  mine: false,
  wholeSchool: false,
  targets: [{ grade: 2, number: null }],
  pinned: false,
  createdAt: "2027-03-05T01:00:00Z",
  editedAt: null,
  ...part,
});

test("읽지 않은 공지의 수를 보여주고, 읽으면 줄이고, 고친 공지는 다시 알려준다", async () => {
  server.notices = [
    notice("체육대회", { pinned: true, body: "신청은 https://example.com/form에서 해요." }),
    notice("시험"),
  ];
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  await user.click(await button("공지, 읽지 않은 공지 2건"));
  await user.click(await screen.findByRole("button", { name: /^고정새 글체육대회 안내/ }));
  const article = within(await screen.findByRole("article", { name: "체육대회 안내" }));
  const link = article.getByRole("link", { name: "https://example.com/form" });
  expect(link.getAttribute("href")).toBe("https://example.com/form");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toContain("noopener");
  expect(screen.getByRole("button", { name: /^고정체육대회 안내/ })).toBeTruthy();
  await user.click(await button("시간표로"));
  expect(await button("공지, 읽지 않은 공지 1건")).toBeTruthy();

  server.notices = [notice("체육대회", { editedAt: "2027-03-08T00:00:00Z" }), notice("시험")];
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await button("공지, 읽지 않은 공지 2건")).toBeTruthy();
});

test("연결이 끊기면 받아 둔 공지를 보여주고, 창이 좁으면 목록과 내용을 번갈아 보여준다", async () => {
  narrow = true;
  server.notices = [notice("시험")];
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  await button("공지, 읽지 않은 공지 1건");
  server.online = false;
  await user.click(await button("공지, 읽지 않은 공지 1건"));
  expect(await screen.findByText(/오전 9:10에 받은 공지를 보여 드려요/)).toBeTruthy();
  await user.click(await screen.findByRole("button", { name: /시험 안내/ }));
  expect(screen.queryByRole("region", { name: "공지 목록" })).toBeNull();
  await user.click(await button("목록으로"));
  expect(screen.getByRole("region", { name: "공지 목록" })).toBeTruthy();
});

test("이 브라우저에서 지우면 저장한 것이 모두 없어지고 학교 코드부터 다시 묻는다", async () => {
  server.notices = [notice("시험")];
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  await user.click(await button("공지, 읽지 않은 공지 1건"));
  await user.click(await screen.findByRole("button", { name: /시험 안내/ }));
  await user.click(await button("시간표로"));
  await user.click(await button("바꾸기"));
  await user.click(await button("이 브라우저에서 지우기"));
  await user.click(await button("취소"));
  expect(profileStore.load()).toBeDefined();

  await user.click(await button("바꾸기"));
  await user.click(await button("이 브라우저에서 지우기"));
  await user.click(await button("지우기"));
  const field = (await screen.findByLabelText("학교 코드")) as HTMLInputElement;
  expect(field.value).toBe("");
  expect(Object.keys(localStorage)).toEqual([]);
  expect(screen.queryByRole("button", { name: "취소" })).toBeNull();
});

test("뒤로 가기로 공지에서 시간표로 돌아오고, 다 정한 뒤에는 정하던 화면으로 돌아가지 않는다", async () => {
  server.notices = [notice("시험")];
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  await user.click(await button("공지, 읽지 않은 공지 1건"));
  await user.click(await screen.findByRole("button", { name: /시험 안내/ }));
  expect(await screen.findByRole("article", { name: "시험 안내" })).toBeTruthy();
  act(() => window.history.back());
  await waitFor(() => expect(screen.queryByRole("article", { name: "시험 안내" })).toBeNull());
  act(() => window.history.back());
  expect(await screen.findByRole("heading", { name: "2학년 1반" })).toBeTruthy();
  act(() => window.history.back());
  await waitFor(() => expect(window.location.search).toBe(""));
  expect(await screen.findByRole("heading", { name: "2학년 1반" })).toBeTruthy();
});

test("저장 공간이 막혀 있어도 창을 닫을 때까지는 쓸 수 있다", async () => {
  const blocked = () => {
    throw new DOMException("막힘", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  const user = await setUp();
  await user.click(await button("나중에 고르기"));
  expect(await screen.findByRole("article", { name: /국어/ })).toBeTruthy();
  forgetAll();
});
