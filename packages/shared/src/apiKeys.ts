/** 학교 관리자가 승인해야 하는 조회. 순서대로 보여준다. */
export const PERMISSIONS = {
  TIMETABLES: ["교사·교실 시간표", "교사와 교실의 주간 시간표 (교사 이름 포함)"],
  MASTER_DATA: ["기초 자료", "학기, 일과, 학급, 과목, 교실, 교사, 수업"],
  CHANGES: ["바뀐 수업", "대강, 보강, 교체, 수업 삭제"],
  CHANGE_REASONS: ["바뀐 수업의 사유", "대강, 보강, 교체, 수업 삭제의 이유"],
  SETTINGS: ["학교 설정", "교사 이름 공개와 교체 승인 방식"],
  DRAFTS: ["공개 전 시간표", "초안을 포함한 모든 시간표"],
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const permissionName = (permission: Permission) => PERMISSIONS[permission][0];

export interface Stop {
  at: string;
  /** 학교 관리자는 이유를 적지 않아도 된다. */
  reason: string | null;
}

/** 외부 프로그램이 학교 한 곳의 자료를 조회할 때 쓰는 키. 키의 값은 발급할 때만 볼 수 있다. */
export interface ApiKey {
  id: string;
  name: string;
  /** 키의 끝 네 글자. */
  hint: string;
  developer: { id: string; githubLogin: string; name: string };
  school: { id: string; name: string };
  /** 학교 관리자가 승인한 조회. */
  permissions: Permission[];
  /** 가장 최근의 신청. */
  request: {
    id: string;
    permissions: Permission[];
    purpose: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    /** 거절한 이유. */
    reason: string | null;
    createdAt: string;
  } | null;
  calls: { today: number; recent: number };
  schoolStop: Stop | null;
  operatorStop: Stop | null;
  createdAt: string;
}

/** 서울의 날짜. */
export const dayOf = (time: string) =>
  new Date(time).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
