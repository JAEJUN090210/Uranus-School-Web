import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => import("@/testing/navigation"));

import { DISCONNECTED, mockApi, Refusal } from "@uranus/shared/testing/api";
import { type Notice, splitLinks, targetLabel } from "@/shared/notices";
import type { Me } from "./me";
import { TeacherApp } from "./TeacherApp";
import { toggleClass, toggleGrade } from "./targets";

const me = (role: Me["role"]): Me => ({
  id: "1",
  loginId: "lee",
  name: "이서연",
  role,
  mustChangePassword: false,
  school: { id: "s", name: "시험고", code: "CODE2345" },
});
const notice = (id: string, part: Partial<Notice> = {}): Notice => ({
  id,
  title: `${id} 안내`,
  body: "내용",
  author: "박지훈",
  mine: false,
  wholeSchool: false,
  targets: [{ grade: 1, number: null }],
  pinned: false,
  createdAt: "2027-03-05T01:00:00Z",
  editedAt: null,
  ...part,
});

let signedInAs: Me["role"];
let narrow: boolean;
let online: boolean;
let notices: Notice[];
let calls: [string, string, unknown][];
let refuse: string | undefined;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/teacher");
  signedInAs = "TEACHER";
  online = true;
  narrow = false;
  vi.stubGlobal("matchMedia", () => ({
    matches: narrow,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  notices = [];
  calls = [];
  refuse = undefined;
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2027-03-08T09:10:00"));
  mockApi(({ method, path, body }) => {
    if (!online) throw DISCONNECTED;
    if (path === "/teacher/me") return me(signedInAs);
    if (path === "/teacher/directory") {
      const classes = [
        { grade: 1, number: 1 },
        { grade: 1, number: 2 },
        { grade: 2, number: 1 },
      ];
      return { teacherId: null, classes, teachers: [], rooms: [] };
    }
    if (method === "GET") {
      return path === "/teacher/notices"
        ? notices
        : path.includes("timetable?")
          ? { days: [] }
          : [];
    }
    calls.push([method, path, body]);
    if (refuse) throw new Refusal(409, refuse);
    const id = path.split("/").find((part) => notices.some((item) => item.id === part));
    const existing = notices.find((item) => item.id === id);
    if (method === "DELETE") {
      notices = notices.filter((item) => item.id !== id);
      return null;
    }
    const saved = existing
      ? { ...existing, ...(body as object) }
      : notice("새", { ...(body as object), mine: true, author: "이서연" });
    notices = [saved, ...notices.filter((item) => item.id !== saved.id)];
    return saved;
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const open = async (role: Me["role"] = "TEACHER") => {
  signedInAs = role;
  window.history.replaceState(null, "", "/teacher");
  render(<TeacherApp />);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.click(await screen.findByRole("button", { name: /^공지/ }));
  return user;
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const list = () => within(screen.getByRole("region", { name: "공지 목록" }));

test("읽지 않은 수를 메뉴에 보여주고, 읽은 기록은 다시 켜도 남는다", async () => {
  notices = [notice("시험"), notice("내", { mine: true }), notice("축제")];
  const user = await open();
  expect(await screen.findByRole("button", { name: "공지 읽지 않은 공지 2건" })).toBeTruthy();
  await user.click(await list().findByRole("button", { name: /시험 안내/ }));
  expect(screen.getByRole("article", { name: "시험 안내" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "고치기" }), "남이 쓴 공지").toBeNull();
  expect(await screen.findByRole("button", { name: "공지 읽지 않은 공지 1건" })).toBeTruthy();

  cleanup();
  await open();
  expect(await screen.findByRole("button", { name: "공지 읽지 않은 공지 1건" })).toBeTruthy();
});

test("대상을 고르고 공지를 써서 올린다", async () => {
  const user = await open();
  await user.click(await screen.findByRole("button", { name: "공지 쓰기" }));
  expect(screen.queryByRole("checkbox", { name: "학교 전체" }), "관리자만 쓸 수 있다").toBeNull();
  await user.click(button("올리기"));
  for (const text of [
    "공지를 볼 학년이나 반을 골라 주세요.",
    "제목을 써 주세요.",
    "내용을 써 주세요.",
  ]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  expect(calls).toEqual([]);

  await user.click(await screen.findByRole("checkbox", { name: "1학년 전체" }));
  await user.click(screen.getByRole("checkbox", { name: "1-2" }));
  await user.click(screen.getByRole("checkbox", { name: "2학년 전체" }));
  await user.type(screen.getByLabelText("제목"), "체육대회");
  await user.type(screen.getByLabelText("내용"), "금요일이에요.");
  await user.click(button("올리기"));

  expect(await screen.findByText("공지를 올렸어요")).toBeTruthy();
  expect(calls).toEqual([
    [
      "POST",
      "/teacher/notices",
      {
        title: "체육대회",
        body: "금요일이에요.",
        wholeSchool: false,
        targets: [
          { grade: 1, number: 1 },
          { grade: 2, number: null },
        ],
      },
    ],
  ]);
  expect(await screen.findByRole("article", { name: "체육대회" })).toBeTruthy();
});

test("쓴 공지를 고치고, 저장하지 않고 나가면 묻고, 지운다", async () => {
  notices = [notice("시험", { mine: true })];
  const user = await open();
  await user.click(await list().findByRole("button", { name: /시험 안내/ }));
  await user.click(button("고치기"));
  await user.type(screen.getByLabelText("내용"), " 추가");
  await user.click(button("내 시간표"));
  const asking = within(await screen.findByRole("alertdialog"));
  await user.click(asking.getAllByRole("button")[0] as HTMLElement);
  await user.click(button("저장하기"));
  expect(await screen.findByText("공지를 고쳤어요")).toBeTruthy();
  expect(calls[0]?.slice(0, 2)).toEqual(["PUT", "/teacher/notices/시험"]);
  expect(screen.getByRole("article").textContent).toContain("내용 추가");

  await user.click(button("삭제"));
  const dialog = within(await screen.findByRole("alertdialog"));
  await user.click(dialog.getByRole("button", { name: "삭제하기" }));
  expect(await screen.findByText("이번 학기에 쓴 공지가 없어요.")).toBeTruthy();
});

test("관리자는 학교 전체에 쓰고, 다른 사람의 공지를 고정하거나 지울 수 있다", async () => {
  notices = [notice("시험")];
  const user = await open("SCHOOL_ADMIN");
  await user.click(await list().findByRole("button", { name: /시험 안내/ }));
  expect(screen.queryByRole("button", { name: "고치기" })).toBeNull();
  expect(button("삭제")).toBeTruthy();
  await user.click(button("위에 고정하기"));
  expect(await screen.findByText("공지를 위에 고정했어요")).toBeTruthy();
  expect(calls[0]).toEqual(["PUT", "/teacher/admin/notices/시험/pin", { pinned: true }]);
  expect(await screen.findByRole("button", { name: "고정 풀기" })).toBeTruthy();
  refuse = "PIN_LIMIT";
  await user.click(button("고정 풀기"));
  expect(await screen.findByText(/3개까지 고정할 수 있어요/)).toBeTruthy();
  refuse = undefined;

  await user.click(button("공지 쓰기"));
  await user.click(screen.getByRole("checkbox", { name: "학교 전체" }));
  expect(screen.queryByRole("checkbox", { name: "1학년 전체" })).toBeNull();
  await user.type(screen.getByLabelText("제목"), "개학");
  await user.type(screen.getByLabelText("내용"), "안내");
  await user.click(button("올리기"));
  await waitFor(() => expect(calls.at(-1)?.[2]).toMatchObject({ wholeSchool: true, targets: [] }));
});

test("연결이 끊기면 받아 둔 공지를 보여주고 쓰지 못하게 한다", async () => {
  notices = [notice("시험")];
  const user = await open();
  await list().findByRole("button", { name: /시험 안내/ });
  online = false;
  await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
  expect(await screen.findByText(/받은 공지를 보여 드려요/)).toBeTruthy();
  await user.click(list().getByRole("button", { name: /시험 안내/ }));
  expect(screen.getByRole("article")).toBeTruthy();
  expect((button("공지 쓰기") as HTMLButtonElement).disabled).toBe(true);
});

test("쓰던 공지가 있으면 뒤로 가기를 눌러도 먼저 묻는다", async () => {
  const user = await open();
  await user.click(await screen.findByRole("button", { name: "공지 쓰기" }));
  await user.type(screen.getByLabelText("제목"), "체육대회");
  act(() => window.history.back());
  await user.click(await screen.findByRole("button", { name: "계속 입력하기" }));
  expect((screen.getByLabelText("제목") as HTMLInputElement).value).toBe("체육대회");

  act(() => window.history.back());
  await user.click(await screen.findByRole("button", { name: "저장하지 않고 나가기" }));
  await waitFor(() => expect(screen.queryByLabelText("제목")).toBeNull());
  expect(screen.getByRole("region", { name: "공지 목록" })).toBeTruthy();
});

test("휴대폰에서는 공지의 목록과 내용을 번갈아 보여준다", async () => {
  narrow = true;
  notices = [notice("시험", { mine: true })];
  const user = await open();
  await user.click(await list().findByRole("button", { name: /시험 안내/ }));
  expect(screen.queryByRole("region", { name: "공지 목록" })).toBeNull();
  await user.click(button("고치기"));
  await user.click(button("취소"));
  expect(screen.getByRole("article", { name: "시험 안내" })).toBeTruthy();
  await user.click(button("목록으로"));
  expect(screen.queryByRole("article")).toBeNull();
  expect(list().getByRole("button", { name: /시험 안내/ })).toBeTruthy();
});

test("글에서 주소를 찾고, 붙어 있는 한글과 문장 부호는 뺀다", () => {
  const links = (text: string) => splitLinks(text).filter((_, index) => index % 2 === 1);
  expect(links("https://a.kr/x?q=1&b=%20에서 (http://b.kr/c), https://d.kr.")).toEqual([
    "https://a.kr/x?q=1&b=%20",
    "http://b.kr/c",
    "https://d.kr",
  ]);
  expect(links("javascript:alert(1) ftp://a.kr www.a.kr")).toEqual([]);
  expect(splitLinks("앞 https://a.kr 뒤").join("")).toBe("앞 https://a.kr 뒤");
});

test("대상을 짧게 적고, 학년 전체에서 한 반을 빼면 나머지 반이 된다", () => {
  const targets = [
    { grade: 1, number: null },
    { grade: 2, number: 3 },
  ];
  expect(targetLabel({ wholeSchool: false, targets })).toBe("1학년, 2-3");
  expect(targetLabel({ wholeSchool: true, targets: [] })).toBe("학교 전체");
  const members = [1, 2, 3].map((number) => ({ grade: 1, number }));
  const without = toggleClass(targets, members, { grade: 1, number: 2 });
  expect(targetLabel({ wholeSchool: false, targets: without })).toBe("2-3, 1-1, 1-3");
  expect(toggleGrade(without, 1)).toEqual([
    { grade: 2, number: 3 },
    { grade: 1, number: null },
  ]);
  expect(toggleGrade(targets, 1)).toEqual([{ grade: 2, number: 3 }]);
});
