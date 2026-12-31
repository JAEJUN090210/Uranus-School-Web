import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

/** 주소에 적힌 학교. */
let search = "";
const listeners = new Set<() => void>();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: (url: string) => {
      search = url.split("?")[1] ?? "";
      for (const listener of listeners) listener();
    },
  }),
  useSearchParams: () => {
    const value = useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => search,
    );
    return new URLSearchParams(value);
  },
}));

import type { Admin } from "./data";
import { OperatorApp } from "./OperatorApp";

const HAN = { id: "s1", name: "한빛고등학교", code: "HANB2345" };
const GAON = { id: "s2", name: "가온중학교", code: "GAON2345" };
const admin = (part: Partial<Admin> = {}): Admin => ({
  id: "a1",
  loginId: "admin.kim",
  name: "김관리",
  active: true,
  mustChangePassword: false,
  locked: false,
  ...part,
});

let calls: [string, string, unknown][];
let respond: Record<string, (body: never) => [number, unknown]>;

beforeEach(() => {
  search = "";
  calls = [];
  respond = {
    "GET /me": () => [200, { id: "o", name: "운영", mustChangePassword: false }],
    "GET /schools": () => [200, [HAN, GAON]],
    "GET /schools/s1/admins": () => [200, [admin()]],
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace("/api/operator", "");
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    if (init.method !== "GET") calls.push([init.method as string, path, body]);
    const [status, data] = respond[`${init.method} ${path}`]?.(body as never) ?? [404, {}];
    return new Response(status === 204 ? null : JSON.stringify(data), { status });
  });
});
afterEach(cleanup);

const show = () => {
  render(<OperatorApp />);
  return userEvent.setup();
};
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const field = (name: string) => screen.findByLabelText(name);

test("로그인하고, 임시 비밀번호면 새 비밀번호부터 정한다", async () => {
  let signedIn = false;
  let changed = false;
  respond["GET /me"] = () =>
    signedIn
      ? [200, { id: "o", name: "운영", mustChangePassword: !changed }]
      : [401, { code: "SESSION_EXPIRED" }];
  respond["POST /login"] = ({ password }: { password: string }) => {
    signedIn = password === "Temp-pass-1";
    return signedIn ? [200, { mustChangePassword: true }] : [401, { code: "INVALID_CREDENTIALS" }];
  };
  respond["POST /password"] = () => {
    changed = true;
    return [200, { mustChangePassword: false }];
  };
  const user = show();
  await screen.findByRole("heading", { name: "운영자 로그인" });
  expect(screen.queryByRole("alert"), "처음 열 때는 끝났다고 하지 않는다").toBeNull();
  await user.click(await button("로그인"));
  expect(screen.getByText("아이디를 입력해 주세요.")).toBeTruthy();

  await user.type(await field("아이디"), "operator");
  await user.type(await field("비밀번호"), "wrong");
  await user.click(await button("로그인"));
  expect(await screen.findByText("아이디와 비밀번호를 다시 확인해 주세요.")).toBeTruthy();
  await user.type(await field("비밀번호"), "Temp-pass-1");
  await user.click(await button("로그인"));

  await user.type(await field("지금 비밀번호"), "Temp-pass-1");
  await user.type(await field("새 비밀번호"), "weak");
  await user.type(await field("새 비밀번호 한 번 더"), "New-pass-1");
  await user.click(await button("비밀번호 바꾸기"));
  expect(calls.some(([, path]) => path === "/password")).toBe(false);
  await user.clear(await field("새 비밀번호"));
  await user.type(await field("새 비밀번호"), "New-pass-1");
  await user.click(await button("비밀번호 바꾸기"));
  expect(await screen.findByRole("heading", { name: "학교" })).toBeTruthy();
});

test("학교를 이름순으로 보여주고 찾고, 새 학교를 등록하면 바로 연다", async () => {
  const user = show();
  const list = within(await screen.findByRole("region", { name: "학교 목록" }));
  const names = () => list.getAllByRole("listitem").map((item) => item.textContent);
  await list.findByText("가온중학교");
  expect(names()).toEqual(["가온중학교학교 코드 GAON2345", "한빛고등학교학교 코드 HANB2345"]);
  await user.type(list.getByLabelText("학교 찾기"), "hanb");
  expect(names()).toHaveLength(1);

  const created = { id: "s3", name: "새봄고등학교", code: "SAEB2345" };
  respond["POST /schools"] = () => {
    respond["GET /schools"] = () => [200, [HAN, GAON, created]];
    return [201, created];
  };
  respond["GET /schools/s3/admins"] = () => [200, []];
  await user.click(await button("학교 등록"));
  await user.click(await button("등록하기"));
  expect(screen.getByText("학교 이름을 입력해 주세요.")).toBeTruthy();
  await user.type(await field("학교 이름"), " 새봄고등학교 ");
  await user.click(await button("등록하기"));
  expect(await screen.findByRole("heading", { name: "새봄고등학교" })).toBeTruthy();
  expect(calls).toEqual([["POST", "/schools", { name: "새봄고등학교" }]]);
  expect(search).toBe("school=s3");
  expect(await screen.findByText(/아직 관리자가 없어요/)).toBeTruthy();
});

test("관리자 계정을 발급하고 임시 비밀번호를 한 번만 보여준다", async () => {
  search = "school=s1";
  respond["POST /schools/s1/admins"] = ({ loginId }: { loginId: string }) =>
    loginId === "admin.kim"
      ? [409, { code: "LOGIN_ID_TAKEN" }]
      : [201, { account: admin({ loginId, name: "이관리" }), temporaryPassword: "Temp-pass-9" }];
  const user = show();
  await user.type(await field("이름"), "이관리");
  await user.type(await field("아이디"), "a b");
  await user.click(await button("계정 발급하기"));
  expect(calls).toEqual([]);
  await user.clear(await field("아이디"));
  await user.type(await field("아이디"), "admin.kim");
  await user.click(await button("계정 발급하기"));
  expect(await screen.findByText(/이미 쓰고 있는 아이디예요/)).toBeTruthy();
  await user.clear(await field("아이디"));
  await user.type(await field("아이디"), "admin.lee");
  await user.click(await button("계정 발급하기"));

  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText("Temp-pass-9")).toBeTruthy();
  await user.click(dialog.getByRole("button", { name: "복사하기" }));
  expect(await navigator.clipboard.readText()).toBe(
    "학교 코드: HANB2345\n아이디: admin.lee\n임시 비밀번호: Temp-pass-9",
  );
  await user.keyboard("{Escape}");
  expect(screen.getByText("Temp-pass-9")).toBeTruthy();
  await user.click(dialog.getByRole("button", { name: "닫기" }));
  await waitFor(() => expect(screen.queryByText("Temp-pass-9")).toBeNull());
});

test("비밀번호를 초기화하고, 계정을 중지했다가 다시 사용하게 한다", async () => {
  search = "school=s1";
  respond["POST /schools/s1/admins/a1/password-reset"] = () => [
    200,
    { account: admin(), temporaryPassword: "Reset-pass-1" },
  ];
  respond["PUT /schools/s1/admins/a1/active"] = ({ active }: { active: boolean }) => {
    respond["GET /schools/s1/admins"] = () => [200, [admin({ active })]];
    return [200, admin({ active })];
  };
  const user = show();
  await user.click(await button("김관리 비밀번호 초기화"));
  await user.click(await button("초기화하기"));
  expect(await screen.findByText("Reset-pass-1")).toBeTruthy();
  await user.click(await button("닫기"));

  await user.click(await button("김관리 사용 중지"));
  await user.click(await button("중지하기"));
  expect(await screen.findByText("사용 중지")).toBeTruthy();
  await user.click(await button("김관리 다시 사용"));
  expect(await button("김관리 사용 중지")).toBeTruthy();
  expect(calls.map(([, , body]) => body)).toEqual([undefined, { active: false }, { active: true }]);
});

test("쓰는 도중 로그인이 끝나면 다시 로그인하게 하고, 연결이 끊기면 로그인을 유지한다", async () => {
  const user = show();
  await screen.findByText("한빛고등학교");
  respond["GET /schools/s1/admins"] = () => [401, { code: "SESSION_EXPIRED" }];
  await user.click(await button(/한빛고등학교/));
  expect(await screen.findByText("로그인이 끝났어요. 다시 로그인해 주세요.")).toBeTruthy();

  cleanup();
  respond["GET /me"] = () => [502, { code: "SERVER_UNAVAILABLE" }];
  show();
  expect(await screen.findByText(/서버에 연결할 수 없어요/)).toBeTruthy();
  respond["GET /me"] = () => [200, { id: "o", name: "운영", mustChangePassword: false }];
  await user.click(await button("다시 연결하기"));
  expect(await screen.findByRole("heading", { name: "학교" })).toBeTruthy();
});

const KEY = {
  id: "k1",
  name: "시간표 위젯",
  hint: "abcd",
  developer: { id: "d1", githubLogin: "kim-dev", name: "김개발" },
  school: { id: "s1", name: "한빛고등학교" },
  permissions: ["TIMETABLES"],
  request: null,
  calls: { today: 40, recent: 1234 },
  schoolStop: null,
  operatorStop: null as { at: string; reason: string } | null,
  createdAt: "2026-12-31T00:00:00Z",
};
const DEVELOPER = {
  id: "d1",
  githubLogin: "kim-dev",
  name: "김개발",
  block: null as { at: string; reason: string } | null,
  createdAt: "2026-12-31T00:00:00Z",
};

test("개발자를 이름, 아이디, 학교로 찾고 키와 호출 수를 본다", async () => {
  respond["GET /developers"] = () => [
    200,
    [
      { developer: DEVELOPER, keys: [KEY] },
      { developer: { ...DEVELOPER, id: "d2", githubLogin: "lee", name: "이개발" }, keys: [] },
    ],
  ];
  const user = show();
  await user.click(await button("개발자"));
  await button(/이개발/);
  await user.type(await field("개발자 찾기"), "한빛");
  expect(screen.queryByRole("button", { name: /이개발/ })).toBeNull();
  await user.click(await button(/김개발.*키 1개 · 오늘 40번/));

  expect(await screen.findByText("시간표 위젯")).toBeTruthy();
  expect(screen.getByText("오늘 40번, 최근 30일 1,234번")).toBeTruthy();
  expect(screen.getByText("교사·교실 시간표")).toBeTruthy();
  await user.click(await button("학교"));
  expect(await button(/한빛고등학교/)).toBeTruthy();
});

test("이유를 꼭 적어 키를 중지하고 개발자를 제한한 뒤 다시 푼다", async () => {
  let developer = DEVELOPER;
  let key = KEY;
  const stop = (reason: string) => ({ at: "2026-12-31T00:00:00Z", reason });
  respond["GET /developers"] = () => [200, [{ developer, keys: [key] }]];
  respond["POST /api-keys/k1/stop"] = ({ reason }: { reason: string }) => {
    key = { ...key, operatorStop: stop(reason) };
    return [200, key];
  };
  respond["DELETE /api-keys/k1/stop"] = () => {
    key = { ...key, operatorStop: null };
    return [200, key];
  };
  respond["POST /developers/d1/block"] = ({ reason }: { reason: string }) => {
    developer = { ...developer, block: stop(reason) };
    return [200, developer];
  };
  respond["DELETE /developers/d1/block"] = () => {
    developer = { ...developer, block: null };
    return [200, developer];
  };
  search = "menu=developers&developer=d1";
  const user = show();

  await user.click(await button("시간표 위젯 키 중지"));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: "중지하기" }));
  expect(dialog.getByText("이유를 입력해 주세요.")).toBeTruthy();
  expect(calls).toEqual([]);
  await user.type(dialog.getByLabelText("이유"), "너무 자주 불러요");
  await user.click(dialog.getByRole("button", { name: "중지하기" }));
  expect(await screen.findByText("운영자가 중지")).toBeTruthy();
  expect(screen.getByText("너무 자주 불러요")).toBeTruthy();
  await user.click(await button("시간표 위젯 다시 사용"));
  await button("시간표 위젯 키 중지");

  await user.click(await button("개발자 제한"));
  await user.type(await field("이유"), "자료를 공개했어요");
  await user.click(await button("제한하기"));
  expect(await screen.findByText(/이유: 자료를 공개했어요/)).toBeTruthy();
  expect(screen.getByText("운영자가 중지"), "제한하면 키도 막힌다").toBeTruthy();
  await user.click(await button("제한 풀기"));
  await button("개발자 제한");
  expect(calls.map(([method, path]) => `${method} ${path}`)).toEqual([
    "POST /api-keys/k1/stop",
    "DELETE /api-keys/k1/stop",
    "POST /developers/d1/block",
    "DELETE /developers/d1/block",
  ]);
});
