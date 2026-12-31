import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ApiKey } from "@uranus/shared/apiKeys";
import { type Call, mockApi, Refusal } from "@uranus/shared/testing/api";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Me } from "@/portal/data";
import { Header } from "@/portal/Header";
import { Providers } from "@/portal/Providers";
import { Keys } from "./Keys";

vi.mock("next/navigation", () => import("@/testing/navigation"));

const KEY: ApiKey = {
  id: "k1",
  name: "우리 반 위젯",
  developer: { id: "d1", githubLogin: "kim-dev", name: "김개발" },
  hint: "abcd",
  school: { id: "s1", name: "한빛고" },
  permissions: [],
  request: null,
  calls: { today: 3, recent: 12 },
  schoolStop: null,
  operatorStop: null,
  createdAt: "2026-12-31T00:00:00Z",
};

let me: Me | null;
let keys: ApiKey[];
let calls: Call[];
let refuse: Refusal | undefined;

beforeEach(() => {
  window.history.replaceState(null, "", "/keys");
  me = { id: "d1", githubLogin: "kim-dev", name: "김개발", block: null };
  keys = [KEY];
  calls = [];
  refuse = undefined;
  mockApi((call) => {
    if (call.method !== "GET") {
      calls.push(call);
      if (refuse) throw refuse;
    }
    if (call.path === "/developer/logout") {
      me = null;
      return null;
    }
    if (!me) throw new Refusal(401, "SESSION_EXPIRED");
    if (call.path === "/developer/me") return me;
    if (call.path.endsWith("/usage")) {
      return Array.from({ length: 30 }, (_, i) => ({
        date: `2026-12-${String(i + 1).padStart(2, "0")}`,
        calls: i === 29 ? 3 : i === 10 ? 9 : 0,
      }));
    }
    if (call.path === "/developer/keys" && call.method === "GET") return keys;
    if (call.path === "/developer/keys") {
      const { name, permissions, purpose } = call.body as {
        name: string;
        permissions: ApiKey["permissions"];
        purpose: string;
      };
      const created: ApiKey = {
        ...KEY,
        id: "k2",
        name,
        calls: { today: 0, recent: 0 },
        request: permissions.length
          ? { id: "r1", permissions, purpose, status: "PENDING", reason: null, createdAt: "" }
          : null,
      };
      keys = [created, ...keys];
      return { key: created, secret: "uranus_secret" };
    }
    if (call.path.endsWith("/secret")) return { key: KEY, secret: "uranus_again" };
    if (call.path.endsWith("/request")) {
      keys = keys.map((key) => ({ ...key, request: null }));
      return keys[0];
    }
    keys = keys.filter((key) => !call.path.endsWith(key.id));
    return null;
  });
});

afterEach(cleanup);

const open = () => {
  render(
    <Providers>
      <Header />
      <Keys />
    </Providers>,
  );
  return userEvent.setup();
};
const button = (name: string) => screen.findByRole("button", { name });

test("로그인하지 않았으면 GitHub 로그인을 안내하고 실패한 이유를 보여준다", async () => {
  me = null;
  window.history.replaceState(null, "", "/keys?login=cancelled");
  open();

  const link = await screen.findByRole("link", { name: "GitHub으로 로그인" });
  expect(link.getAttribute("href")).toBe("/api/auth/login");
  expect(screen.getByRole("alert").textContent).toContain("취소했어요");
});

test("로그아웃하면 키가 사라지고 로그인하기 전으로 돌아간다", async () => {
  const user = open();
  await screen.findByText("우리 반 위젯");
  await user.click(await button("로그아웃"));

  await screen.findByRole("link", { name: "GitHub으로 로그인" });
  expect(screen.queryByText("우리 반 위젯")).toBeNull();
  expect(screen.queryByText("김개발")).toBeNull();
});

test("승인이 필요 없는 키는 용도를 묻지 않고, 값은 한 번만 보여준다", async () => {
  const user = open();
  await user.click(await button("키 만들기"));
  expect(screen.queryByLabelText("어디에 쓰나요?")).toBeNull();
  await user.click(await button("만들기"));
  expect(screen.getByText("이름을 입력해 주세요.")).toBeDefined();
  expect(calls).toEqual([]);

  await user.type(screen.getByLabelText("이름"), "알림 봇");
  await user.type(screen.getByLabelText("학교 코드"), "abcd2345");
  await user.click(await button("만들기"));

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("uranus_secret")).toBeDefined();
  expect(calls[0]?.body).toEqual({
    name: "알림 봇",
    schoolCode: "ABCD2345",
    permissions: [],
    purpose: "",
  });
  await user.keyboard("{Escape}");
  expect(screen.getByText("uranus_secret")).toBeDefined();
  await user.click(within(dialog).getByRole("button", { name: "닫기" }));
  await waitFor(() => expect(screen.queryByText("uranus_secret")).toBeNull());
  expect(screen.getByRole("heading", { name: "알림 봇" })).toBeDefined();
});

test("사유를 고르면 바뀐 수업도 함께 고르고, 용도를 적어야 보낸다", async () => {
  const user = open();
  await user.click(await button("키 만들기"));
  await user.type(screen.getByLabelText("이름"), "알림 봇");
  await user.type(screen.getByLabelText("학교 코드"), "ABCD2345");
  await user.click(screen.getByLabelText("바뀐 수업의 사유"));
  expect((screen.getByLabelText("바뀐 수업") as HTMLInputElement).checked).toBe(true);
  await user.click(await button("만들기"));
  expect(screen.getByText("학교 관리자가 보고 승인할 수 있게 적어 주세요.")).toBeDefined();
  expect(calls).toEqual([]);

  await user.type(screen.getByLabelText("어디에 쓰나요?"), "학급 채팅방 알림");
  await user.click(await button("만들기"));
  await screen.findByText("uranus_secret");
  expect(calls[0]?.body).toMatchObject({ permissions: ["CHANGES", "CHANGE_REASONS"] });
  expect(screen.getByText("학교의 승인을 기다리고 있어요")).toBeDefined();

  await user.click(await button("닫기"));
  await user.click(await button("신청 취소"));
  await button("조회 더 신청하기");
  expect(calls.at(-1)).toMatchObject({ method: "DELETE", path: "/developer/keys/k2/request" });
});

test("틀린 학교 코드는 그 칸에 알려주고 적은 것은 그대로 둔다", async () => {
  refuse = new Refusal(404, "SCHOOL_CODE_NOT_FOUND");
  const user = open();
  await user.click(await button("키 만들기"));
  await user.type(screen.getByLabelText("이름"), "알림 봇");
  await user.type(screen.getByLabelText("학교 코드"), "WRONG234");
  await user.click(await button("만들기"));

  await screen.findByText(/없는 학교 코드예요/);
  expect((screen.getByLabelText("이름") as HTMLInputElement).value).toBe("알림 봇");
});

test("중지와 거절의 이유를 보여준다", async () => {
  keys = [
    {
      ...KEY,
      schoolStop: { at: "", reason: "행사 기간" },
      request: {
        id: "r1",
        permissions: ["DRAFTS"],
        purpose: "용도",
        status: "REJECTED",
        reason: "초안은 공개하지 않아요",
        createdAt: "",
      },
    },
  ];
  const user = open();
  await user.click(await screen.findByText("우리 반 위젯"));

  expect(await screen.findByText(/학교에서 이 키를 중지했어요/)).toBeDefined();
  expect(screen.getByText(/행사 기간/)).toBeDefined();
  expect(screen.getByText(/초안은 공개하지 않아요/)).toBeDefined();
  expect(screen.getAllByText("학교가 중지").length).toBe(2);
});

test("제한된 개발자는 이유를 보고 삭제만 할 수 있다", async () => {
  if (me) me.block = { at: "", reason: "학교의 자료를 공개했어요" };
  const user = open();
  await screen.findByText(/학교의 자료를 공개했어요/);
  expect((await button("키 만들기")).hasAttribute("disabled")).toBe(true);
  await user.click(await screen.findByText("우리 반 위젯"));
  expect(screen.queryByRole("button", { name: "재발급" })).toBeNull();
  expect(screen.queryByRole("button", { name: "조회 더 신청하기" })).toBeNull();

  await user.click(await button("삭제"));
  await user.click(await button("삭제하기"));
  await waitFor(() => expect(screen.queryByText("우리 반 위젯")).toBeNull());
  expect(calls).toMatchObject([{ method: "DELETE", path: "/developer/keys/k1" }]);
});

test("사용량을 합계와 하루씩 보여준다", async () => {
  const user = open();
  await user.click(await screen.findByText("우리 반 위젯"));

  expect(await screen.findByText("12번")).toBeDefined();
  expect(await screen.findByText("가장 많은 날 9번")).toBeDefined();
  expect(screen.getAllByRole("row").length).toBe(31);
});

test("5개를 만들었으면 더 만들 수 없다", async () => {
  keys = Array.from({ length: 5 }, (_, i) => ({ ...KEY, id: `k${i}`, name: `키 ${i}` }));
  open();
  await screen.findByText("키는 5개까지 만들 수 있어요.");
  expect((await button("키 만들기")).hasAttribute("disabled")).toBe(true);
});
