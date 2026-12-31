import { useQuery } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import type { ApiKey, Stop } from "@uranus/shared/apiKeys";

export interface Me {
  id: string;
  name: string;
  mustChangePassword: boolean;
}

export interface School {
  id: string;
  name: string;
  code: string;
}

/** 학교 관리자 계정. */
export interface Admin {
  id: string;
  loginId: string;
  name: string;
  active: boolean;
  mustChangePassword: boolean;
  /** 비밀번호를 여러 번 틀려 잠시 로그인할 수 없다. */
  locked: boolean;
}

/** 발급한 계정. 임시 비밀번호는 이때 한 번만 볼 수 있다. */
export interface Issued {
  account: Admin;
  temporaryPassword: string;
}

const SCHOOLS = "/operator/schools";

export const adminsPath = (schoolId: string) => `${SCHOOLS}/${schoolId}/admins`;

const useList = <T>(path: string, enabled = true) =>
  useQuery({ queryKey: [path], queryFn: () => request<T[]>("GET", path), enabled });

export const useSchools = () => useList<School>(SCHOOLS);
export const useAdmins = (schoolId: string) => useList<Admin>(adminsPath(schoolId));

export const createSchool = (name: string) => request<School>("POST", SCHOOLS, { name });

export const issueAdmin = (schoolId: string, input: { loginId: string; name: string }) =>
  request<Issued>("POST", adminsPath(schoolId), input);

export const resetPassword = (schoolId: string, adminId: string) =>
  request<Issued>("POST", `${adminsPath(schoolId)}/${adminId}/password-reset`);

export const setActive = (schoolId: string, adminId: string, active: boolean) =>
  request<Admin>("PUT", `${adminsPath(schoolId)}/${adminId}/active`, { active });

export type Status = "waiting" | "active" | "locked" | "inactive";

export const statusOf = (admin: Admin): Status => {
  if (!admin.active) return "inactive";
  if (admin.locked) return "locked";
  return admin.mustChangePassword ? "waiting" : "active";
};

/** 서버와 같은 조건을 먼저 확인한다. */
export const loginIdError = (loginId: string) =>
  /^[A-Za-z0-9._-]{4,30}$/.test(loginId)
    ? undefined
    : "영문, 숫자, 점, 밑줄, 하이픈으로 4~30자를 써 주세요.";

/** GitHub으로 가입한 외부 개발자. */
export interface Developer {
  id: string;
  githubLogin: string;
  name: string;
  /** 제한하지 않았으면 null이다. */
  block: Stop | null;
  createdAt: string;
}

export interface DeveloperWithKeys {
  developer: Developer;
  keys: ApiKey[];
}

const DEVELOPERS = "/operator/developers";

export const useDevelopers = () => useList<DeveloperWithKeys>(DEVELOPERS);

export const blockDeveloper = (id: string, reason: string) =>
  request<Developer>("POST", `${DEVELOPERS}/${id}/block`, { reason });

export const unblockDeveloper = (id: string) =>
  request<Developer>("DELETE", `${DEVELOPERS}/${id}/block`);

export const stopKey = (id: string, reason: string) =>
  request<ApiKey>("POST", `/operator/api-keys/${id}/stop`, { reason });

export const resumeKey = (id: string) => request<ApiKey>("DELETE", `/operator/api-keys/${id}/stop`);
