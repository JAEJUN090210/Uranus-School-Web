import { request as send } from "@uranus/shared/api";
import { type ApiError, messageOf as describe } from "@uranus/shared/errors";

export interface School {
  name: string;
  classes: { grade: number; number: number }[];
}

/** 학교 코드로 조회한다. path는 /student 다음 부분이다. */
export const request = <T>(code: string, path: string) =>
  send<T>("GET", `/student${path}`, undefined, { "x-school-code": code });

export const messageOf = (error: unknown) =>
  describe(error, { NOT_FOUND: "이 반의 시간표가 없어요. 반을 다시 골라 주세요." });

/** 학교가 코드를 바꿔서 저장해 둔 코드를 더 이상 쓸 수 없다. */
export const isCodeRejected = (error: unknown) =>
  (error as (ApiError & { code?: string }) | null)?.code === "SCHOOL_CODE_NOT_FOUND";
