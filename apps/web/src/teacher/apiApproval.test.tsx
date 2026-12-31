import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ApiKey } from "@uranus/shared/apiKeys";
import { type Call, mockApi, Refusal } from "@uranus/shared/testing/api";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => import("@/testing/navigation"));

import type { Me } from "./me";
import { TeacherApp } from "./TeacherApp";

const key = (part: Partial<ApiKey> = {}): ApiKey => ({
  id: "k1",
  name: "교실 알림 봇",
  hint: "abcd",
  developer: { id: "d1", githubLogin: "kim-dev", name: "김개발" },
  school: { id: "s", name: "시험고" },
  permissions: [],
  request: {
    id: "r1",
    permissions: ["CHANGES", "CHANGE_REASONS"],
    purpose: "학급 채팅방에 알려요",
    status: "PENDING",
    reason: null,
    createdAt: "2026-12-31T00:00:00Z",
  },
  calls: { today: 3, recent: 1200 },
  schoolStop: null,
  operatorStop: null,
  createdAt: "2026-12-31T00:00:00Z",
  ...part,
});
const APPROVED = key({
  id: "k2",
  name: "시간표 위젯",
  permissions: ["TIMETABLES"],
  request: { ...(key().request as NonNullable<ApiKey["request"]>), id: "r2", status: "APPROVED" },
});

let role: Me["role"];
let narrow: boolean;
let keys: ApiKey[];
let calls: Call[];
let refusal: Refusal | undefined;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/teacher?menu=api");
  role = "SCHOOL_ADMIN";
  narrow = false;
  keys = [key(), APPROVED];
  calls = [];
  refusal = undefined;
  vi.stubGlobal("matchMedia", () => ({
    matches: narrow,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  mockApi((call) => {
    const { method, path, body } = call;
    if (path === "/teacher/me") {
      return {
        id: "1",
        loginId: "admin",
        name: "정유진",
        role,
        mustChangePassword: false,
        school: { id: "s", name: "시험고", code: "CODE2345" },
      };
    }
    if (path === "/teacher/directory") {
      return { teacherId: null, classes: [], teachers: [], rooms: [] };
    }
    if (method !== "GET") {
      calls.push(call);
      if (refusal) {
        keys = keys.filter((item) => item.id !== "k1");
        throw refusal;
      }
      const { reason = null } = (body ?? {}) as { reason?: string };
      const change = (part: (item: ApiKey) => Partial<ApiKey>) => {
        keys = keys.map((item) =>
          path.includes(`/${item.id}/`) || path.includes(`/${item.request?.id}/`)
            ? { ...item, ...part(item) }
            : item,
        );
      };
      if (path.endsWith("/approval")) {
        change((item) => ({
          permissions: item.request?.permissions ?? [],
          request: item.request && { ...item.request, status: "APPROVED" },
        }));
      } else if (path.endsWith("/rejection")) {
        change((item) => ({
          request: item.request && { ...item.request, status: "REJECTED", reason },
        }));
      } else {
        change(() => ({
          schoolStop: method === "DELETE" ? null : { at: "2026-12-31T00:00:00Z", reason },
        }));
      }
      return keys[0];
    }
    if (path === "/teacher/admin/api-keys") {
      if (role !== "SCHOOL_ADMIN") throw new Refusal(403, "FORBIDDEN");
      calls.push(call);
      return keys;
    }
    return [];
  });
});
afterEach(cleanup);

const show = () => {
  render(<TeacherApp />);
  return userEvent.setup();
};
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const region = (name: string) => within(screen.getByRole("region", { name }));
const sent = () => calls.filter((call) => call.method !== "GET");

test("관리자에게만 메뉴가 보이고 승인할 신청의 수를 알려준다", async () => {
  show();
  await button("API 승인 승인할 신청 1건");
  cleanup();

  role = "TEACHER";
  calls = [];
  show();
  await button(/공지/);
  expect(screen.queryByRole("button", { name: /API 승인/ })).toBeNull();
  expect(calls).toEqual([]);
});

test("용도와 신청한 조회를 보고 승인한다", async () => {
  const user = show();
  await user.click(await button(/교실 알림 봇/));
  const detail = region("신청 내용");
  expect(detail.getByText("학급 채팅방에 알려요")).toBeDefined();
  expect(detail.getByText("바뀐 수업의 사유")).toBeDefined();
  expect(detail.getByRole("link", { name: /kim-dev/ }).getAttribute("href")).toBe(
    "https://github.com/kim-dev",
  );

  await user.click(detail.getByRole("button", { name: "승인하기" }));
  await waitFor(() => expect(region("신청 내용").getByText("승인한 조회")).toBeDefined());
  expect(sent()).toMatchObject([
    { method: "POST", path: "/teacher/admin/api-key-requests/r1/approval" },
  ]);
  expect(region("승인할 신청").getByText("승인할 신청이 없어요.")).toBeDefined();
  expect(region("처리한 신청").getByText("교실 알림 봇")).toBeDefined();
});

test("이유를 적어 거절한다", async () => {
  const user = show();
  await user.click(await button(/교실 알림 봇/));
  await user.click(await button("거절하기"));
  const dialog = within(await screen.findByRole("dialog"));
  await user.type(dialog.getByLabelText("이유"), " 사유는 빼 주세요 ");
  await user.click(dialog.getByRole("button", { name: "거절하기" }));

  await waitFor(() => expect(screen.getAllByText("거절됨").length).toBe(2));
  expect(sent()[0]?.body).toEqual({ reason: "사유는 빼 주세요" });
  expect(region("신청 내용").getByText(/사유는 빼 주세요/)).toBeDefined();
});

test("승인한 키를 이유 없이도 중지하고 다시 쓰게 한다", async () => {
  const user = show();
  await user.click(await button(/시간표 위젯/));
  expect(screen.queryByRole("button", { name: "승인하기" })).toBeNull();
  await user.click(await button("키 중지"));
  await user.click(
    within(await screen.findByRole("dialog")).getByRole("button", { name: "중지하기" }),
  );
  await waitFor(() => expect(screen.getAllByText("학교가 중지").length).toBe(2));

  await user.click(await button("다시 사용"));
  await waitFor(() => expect(screen.queryByText("학교가 중지")).toBeNull());
  expect(sent().map((call) => [call.method, call.path])).toEqual([
    ["POST", "/teacher/admin/api-keys/k2/stop"],
    ["DELETE", "/teacher/admin/api-keys/k2/stop"],
  ]);
});

test("그사이 개발자가 신청을 취소했으면 알리고 목록을 다시 받는다", async () => {
  const user = show();
  await user.click(await button(/교실 알림 봇/));
  refusal = new Refusal(409, "API_REQUEST_CLOSED");
  await user.click(await button("승인하기"));

  await waitFor(() => expect(screen.queryByText("교실 알림 봇")).toBeNull());
  expect(await screen.findByText(/개발자가 취소한 신청/)).toBeDefined();
});

test("휴대폰에서는 목록과 내용을 번갈아 보여준다", async () => {
  narrow = true;
  const user = show();
  await user.click(await button(/교실 알림 봇/));
  expect(screen.queryByRole("region", { name: "승인할 신청" })).toBeNull();
  await user.click(await button("목록으로"));
  expect(screen.getByRole("region", { name: "승인할 신청" })).toBeDefined();
});
