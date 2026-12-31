/** 학교 관리자가 승인해야 하는 조회. 순서대로 보여준다. */
export const PERMISSIONS = {
  TIMETABLES: ["교사·교실 시간표", "교사와 교실의 주간 시간표 (교사 이름 포함)"],
  MASTER_DATA: ["기초 자료", "학기, 일과, 학급, 과목, 교실, 교사, 수업"],
  CHANGES: ["바뀐 수업", "대강, 보강, 교체, 수업 삭제"],
  CHANGE_REASONS: ["바뀐 수업의 사유", "'바뀐 수업'과 함께 신청해요."],
  SETTINGS: ["학교 설정", "교사 이름 공개와 교체 승인 방식"],
  DRAFTS: ["공개 전 시간표", "초안을 포함한 모든 시간표"],
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const permissionName = (permission: Permission) => PERMISSIONS[permission][0];
