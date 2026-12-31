import { useQuery } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import { isSessionExpired, messageOf as sharedMessageOf } from "@uranus/shared/errors";
import type { Permission } from "@/docs/permissions";

export interface Stop {
  at: string;
  reason: string | null;
}

export interface Me {
  id: string;
  githubLogin: string;
  name: string;
  /** 운영자가 제한하지 않았으면 null이다. */
  block: Stop | null;
}

export interface ApiKey {
  id: string;
  name: string;
  /** 키의 끝 네 글자. */
  hint: string;
  school: { id: string; name: string };
  permissions: Permission[];
  request: {
    id: string;
    permissions: Permission[];
    purpose: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    reason: string | null;
    createdAt: string;
  } | null;
  calls: { today: number; recent: number };
  schoolStop: Stop | null;
  operatorStop: Stop | null;
  createdAt: string;
}

export interface Issued {
  key: ApiKey;
  secret: string;
}

export interface Day {
  date: string;
  calls: number;
}

export const ME = ["me"];
export const KEYS = ["keys"];

/** 로그인하지 않았으면 null이다. */
export const useMe = () =>
  useQuery({
    queryKey: ME,
    queryFn: async () => {
      try {
        return await request<Me>("GET", "/developer/me");
      } catch (error) {
        if (isSessionExpired(error)) return null;
        throw error;
      }
    },
  });

export const useKeys = () =>
  useQuery({ queryKey: KEYS, queryFn: () => request<ApiKey[]>("GET", "/developer/keys") });

export const useUsage = (id: string) =>
  useQuery({
    queryKey: [...KEYS, id, "usage"],
    queryFn: () => request<Day[]>("GET", `/developer/keys/${id}/usage`),
  });

export const createKey = (input: {
  schoolCode: string;
  name: string;
  permissions: Permission[];
  purpose: string;
}) => request<Issued>("POST", "/developer/keys", input);

export const reissueKey = (id: string) => request<Issued>("POST", `/developer/keys/${id}/secret`);

export const deleteKey = (id: string) => request<null>("DELETE", `/developer/keys/${id}`);

export const requestPermissions = (id: string, permissions: Permission[], purpose: string) =>
  request<ApiKey>("POST", `/developer/keys/${id}/request`, { permissions, purpose });

export const withdrawRequest = (id: string) =>
  request<ApiKey>("DELETE", `/developer/keys/${id}/request`);

export const messageOf = (error: unknown) =>
  sharedMessageOf(error, {
    SCHOOL_CODE_NOT_FOUND: "없는 학교 코드예요. 학교에서 받은 코드를 다시 확인해 주세요.",
    API_KEY_LIMIT: "키는 5개까지 만들 수 있어요. 쓰지 않는 키를 먼저 삭제해 주세요.",
    API_REQUEST_PENDING: "이미 승인을 기다리는 신청이 있어요.",
    API_REQUEST_CLOSED: "그사이 학교에서 신청을 처리했어요.",
    DEVELOPER_BLOCKED: "운영자가 사용을 제한해서 할 수 없어요.",
    NOT_FOUND: "그사이 삭제된 키예요.",
  });

export const day = (time: string) =>
  new Date(time).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
