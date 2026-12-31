import { request } from "@uranus/shared/api";
import type { ApiKey } from "@uranus/shared/apiKeys";
import { useLive } from "./data";
import { useIsAdmin } from "./me";

const KEYS = "/teacher/admin/api-keys";

/** 우리 학교에 조회를 신청한 적이 있는 키. */
export const useApiKeys = () => useLive<ApiKey[]>(KEYS, useIsAdmin());

export const isPending = (key: ApiKey) => key.request?.status === "PENDING";

/** 승인을 기다리는 신청의 수. */
export const usePendingKeys = () => (useApiKeys().data ?? []).filter(isPending).length;

export const approve = (requestId: string) =>
  request<ApiKey>("POST", `/teacher/admin/api-key-requests/${requestId}/approval`);

export const reject = (requestId: string, reason: string) =>
  request<ApiKey>("POST", `/teacher/admin/api-key-requests/${requestId}/rejection`, { reason });

export const stop = (keyId: string, reason: string) =>
  request<ApiKey>("POST", `${KEYS}/${keyId}/stop`, { reason });

export const resume = (keyId: string) => request<ApiKey>("DELETE", `${KEYS}/${keyId}/stop`);
