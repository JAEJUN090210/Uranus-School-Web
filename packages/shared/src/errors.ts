export type ApiError =
  | { kind: "network" | "sessionExpired" }
  | { kind: "api"; status: number; code: string; message: string; details: unknown };

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "아이디와 비밀번호를 다시 확인해 주세요.",
  ACCOUNT_LOCKED: "여러 번 틀려서 30분 동안 로그인할 수 없어요. 나중에 다시 시도해 주세요.",
  CURRENT_PASSWORD_MISMATCH: "지금 비밀번호가 맞지 않아요.",
  PASSWORD_POLICY: "영문, 숫자, 특수문자를 모두 넣어 8자 이상으로 정해 주세요.",
  PASSWORD_TOO_LONG: "비밀번호가 너무 길어요.",
  PASSWORD_UNCHANGED: "지금 비밀번호와 다른 비밀번호로 정해 주세요.",
  LOGIN_ID_TAKEN: "이 학교에서 이미 쓰고 있는 아이디예요. 다른 아이디로 정해 주세요.",
  SCHOOL_CODE_NOT_FOUND: "없는 학교 코드예요. 선생님께 받은 코드를 다시 확인해 주세요.",
  TOO_MANY_ATTEMPTS: "학교 코드를 여러 번 틀려서 잠시 막혔어요. 5분 뒤에 다시 해 주세요.",
  NOT_FOUND: "그사이 삭제된 자료예요. 목록을 다시 확인해 주세요.",
  NOT_SWAPPABLE: "그사이 시간표가 바뀌어서 교체할 수 없어요. 다시 확인해 주세요.",
  SWAP_CLOSED: "이미 처리됐거나 기한이 지난 요청이에요.",
  REQUEST_CLOSED: "이미 처리됐거나 기한이 지난 요청이에요.",
  REQUEST_IN_PROGRESS: "이미 신청하고 답을 기다리는 수업이에요.",
  NO_ACCOUNT: "로그인 계정이 없는 선생님이에요. 다른 선생님을 골라 주세요.",
  ALREADY_SUBSTITUTED: "이미 대강을 배정한 수업이에요.",
  TEACHER_BUSY: "같은 시간에 다른 수업이 있는 교사예요. 다른 교사를 골라 주세요.",
  TEACHER_UNAVAILABLE: "그 시간에 수업할 수 없는 교사예요. 다른 교사를 골라 주세요.",
  CLASS_BUSY: "같은 시간에 수업이 있는 반이에요. 다른 시간을 골라 주세요.",
  ROOM_BUSY: "같은 시간에 다른 수업이 쓰는 교실이에요. 다른 교실을 골라 주세요.",
  LESSON_STARTED: "이미 시작한 수업이라 바꿀 수 없어요.",
  PIN_LIMIT: "공지는 3개까지 고정할 수 있어요. 다른 공지의 고정을 먼저 풀어 주세요.",
  NO_TERM: "아직 학기가 없어서 공지를 쓸 수 없어요. 학교 관리자에게 알려 주세요.",
  FORBIDDEN: "이 일을 할 권한이 없어요.",
};

/** 오류를 사용자가 다음에 할 일을 알 수 있는 문장으로 바꾼다. codes는 이 화면에서만 다르게 적을 문장이다. */
export function messageOf(error: unknown, codes: Record<string, string> = {}): string {
  const { kind, ...rest } = error as ApiError;
  switch (kind) {
    case "network":
      return "서버에 연결할 수 없어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
    case "sessionExpired":
      return "로그인이 끝났어요. 다시 로그인해 주세요.";
    case "api": {
      const { code, message } = rest as { code: string; message: string };
      return codes[code] ?? MESSAGES[code] ?? (message || "잠시 후 다시 시도해 주세요.");
    }
    default:
      return "문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
  }
}

/** 서버가 알려준 입력 칸별 오류. */
export function fieldErrorsOf(error: unknown): Record<string, string> {
  const details = (error as { details?: { fields?: Record<string, string> } } | null)?.details;
  return details?.fields ?? {};
}

export const isSessionExpired = (error: unknown) =>
  (error as ApiError | null)?.kind === "sessionExpired";

export const isNetworkError = (error: unknown) => (error as ApiError | null)?.kind === "network";
