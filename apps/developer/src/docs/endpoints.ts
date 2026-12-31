import type { Permission } from "@uranus/shared/apiKeys";
import samples from "./samples.json";

export interface Param {
  name: string;
  description: string;
  required?: boolean;
  /** 예제와 시험해 보기에 미리 적어 둘 값. */
  example?: string;
}

export interface Endpoint {
  id: string;
  title: string;
  /** {id}는 params의 첫 번째 값으로 바꾼다. */
  path: keyof typeof samples;
  description?: string;
  params: Param[];
  /** 이름만으로 알기 어려운 응답 값. */
  fields: [name: string, description: string][];
}

export interface Group {
  title: string;
  /** 없으면 모든 키가 쓸 수 있다. */
  permission?: Permission;
  endpoints: Endpoint[];
}

const CLASS: Param[] = [
  { name: "grade", description: "학년", required: true, example: "1" },
  { name: "number", description: "반", required: true, example: "1" },
];
const DATE: Param = {
  name: "date",
  description: "그날이 속한 주의 월요일부터 금요일까지 보내요.\n없으면 이번 주예요.",
  example: "2027-01-04",
};
const range = (weeks: number): Param[] => [
  { name: "from", description: "시작일.\n없으면 오늘이에요." },
  { name: "to", description: `종료일.\n없으면 시작일부터 ${weeks}주 뒤까지예요.` },
];
const id = (description: string): Param[] => [{ name: "id", description, required: true }];
const TERM = id("학기의 id.\n학기 목록에서 확인해요.");

const WEEK: Endpoint["fields"] = [
  ["inTerm", "학기 중인 날인지. 방학이면 false예요."],
  ["publishedAt", "그날 시간표를 공개한 때. 공개하기 전이면 null이에요."],
  ["lessons", "그날 하는 수업. 교체와 대강, 보강을 반영했어요."],
  ["removed", "원래 그날이지만 하지 않는 수업"],
  ["length", "이어서 하는 교시 수"],
  ["movedFrom, movedTo", "교체로 옮긴 수업의 원래 때와 옮겨 간 때"],
  ["makeup", "보강이면 true"],
  ["closure", "삭제한 수업이면 값이 있어요."],
  ["sections", "이동수업이면 분반이 여러 개예요."],
  ["originalTeachers", "대강이면 원래 담당 교사, 아니면 null"],
];

export const GROUPS: Group[] = [
  {
    title: "바로 쓸 수 있는 조회",
    endpoints: [
      {
        id: "school",
        title: "학교와 학급 목록",
        path: "/school",
        params: [],
        fields: [],
      },
      {
        id: "class-timetable",
        title: "학급 시간표",
        path: "/timetable",
        description: "교사 이름은 학교 설정에 따라 가리거나 빼고 보내요.",
        params: [...CLASS, DATE],
        fields: WEEK,
      },
      {
        id: "notices",
        title: "공지",
        path: "/notices",
        description: "그 반이 보는 이번 학기 공지예요.",
        params: CLASS,
        fields: [
          ["targets", "공지를 보는 학년과 반. number가 null이면 그 학년 전체예요."],
          ["editedAt", "고친 적이 없으면 null이에요."],
          ["mine", "늘 false예요."],
        ],
      },
      {
        id: "news",
        title: "소식",
        path: "/news",
        description: "그 반이 받은 최근 하루의 알림이에요.",
        params: CLASS,
        fields: [
          ["kind", "소식의 종류. 새 시간표, 바뀐 수업, 공지를 구분해요."],
          ["detail", "종류마다 필요한 값만 있고 나머지는 null이에요."],
        ],
      },
    ],
  },
  {
    title: "교사·교실 시간표",
    permission: "TIMETABLES",
    endpoints: [
      {
        id: "directory",
        title: "교사와 교실 목록",
        path: "/directory",
        params: [],
        fields: [],
      },
      {
        id: "teacher-timetable",
        title: "교사 시간표",
        path: "/teachers/{id}/timetable",
        params: [...id("교사의 id.\n교사와 교실 목록에서 확인해요."), DATE],
        fields: WEEK,
      },
      {
        id: "room-timetable",
        title: "교실 시간표",
        path: "/rooms/{id}/timetable",
        params: [...id("교실의 id.\n교사와 교실 목록에서 확인해요."), DATE],
        fields: WEEK,
      },
    ],
  },
  {
    title: "기초 자료",
    permission: "MASTER_DATA",
    endpoints: [
      { id: "subjects", title: "과목", path: "/subjects", params: [], fields: [] },
      { id: "rooms", title: "교실", path: "/rooms", params: [], fields: [] },
      {
        id: "teachers",
        title: "교사",
        path: "/teachers",
        params: [],
        fields: [["label", "이름이 같은 교사를 구분하는 말. 필요 없으면 null이에요."]],
      },
      { id: "terms", title: "학기", path: "/terms", params: [], fields: [] },
      {
        id: "schedule",
        title: "일과",
        path: "/terms/{id}/schedule",
        params: TERM,
        fields: [["periodsByDay", "월요일부터 금요일까지의 교시 수"]],
      },
      { id: "classes", title: "학급", path: "/terms/{id}/classes", params: TERM, fields: [] },
      {
        id: "teacher-conditions",
        title: "교사별 편성 조건",
        path: "/terms/{id}/teacher-conditions",
        params: TERM,
        fields: [
          ["maxDailyLessons, maxConsecutiveLessons", "null이면 학교 기본값을 써요."],
          ["unavailable", "수업할 수 없는 시간. day는 1(월)부터 5(금)까지예요."],
        ],
      },
      {
        id: "lessons",
        title: "수업",
        path: "/terms/{id}/lessons",
        params: TERM,
        fields: [
          ["blocks", "주당 시수를 나누는 방식. [2, 1]은 2시간 연속 한 번과 1시간 한 번이에요."],
          ["fixedSlots", "시간을 고정한 수업. block은 blocks에서의 순서예요."],
        ],
      },
    ],
  },
  {
    title: "바뀐 수업",
    permission: "CHANGES",
    endpoints: [
      {
        id: "substitutions",
        title: "대강",
        path: "/substitutions",
        params: range(4),
        fields: [
          ["teacher, substitute", "원래 담당 교사와 대신 수업하는 교사"],
          ["reason", "사유를 승인받지 않은 키에는 null로 보내요."],
        ],
      },
      {
        id: "makeups",
        title: "보강",
        path: "/makeups",
        params: range(4),
        fields: [["reason", "사유를 승인받지 않은 키에는 null로 보내요."]],
      },
      {
        id: "swaps",
        title: "교체",
        path: "/swaps",
        params: [{ name: "from", description: "시작일.\n없으면 4주 전부터예요." }],
        fields: [
          ["status", "APPLIED면 시간표에 반영한 교체예요."],
          ["requester, peer", "바꾸기 전의 두 수업"],
          ["reason, note", "사유를 승인받지 않은 키에는 null로 보내요."],
        ],
      },
      {
        id: "closures",
        title: "수업 삭제",
        path: "/closures",
        params: range(26),
        fields: [
          ["firstPeriod, lastPeriod", "하루 전체면 null이에요."],
          ["wholeSchool", "학교 전체면 true이고 targets가 비어 있어요."],
          ["reason", "사유를 승인받지 않은 키에는 null로 보내요."],
        ],
      },
    ],
  },
  {
    title: "학교 설정",
    permission: "SETTINGS",
    endpoints: [
      {
        id: "settings",
        title: "학교 설정",
        path: "/settings",
        params: [],
        fields: [
          ["teacherNameVisibility", "학생에게 보이는 교사 이름. FULL, MASKED, HIDDEN"],
          ["swapApproval", "교체 승인. PEER_AND_ADMIN, PEER_ONLY"],
        ],
      },
    ],
  },
  {
    title: "공개 전 시간표",
    permission: "DRAFTS",
    endpoints: [
      {
        id: "timetables",
        title: "시간표 목록",
        path: "/terms/{id}/timetables",
        params: TERM,
        fields: [
          ["status", "DONE이면 편성이 끝난 시간표예요."],
          ["effectiveFrom", "적용 시작일.\n공개하기 전이면 null이에요."],
        ],
      },
      {
        id: "timetable",
        title: "시간표 내용",
        path: "/timetables/{id}",
        params: id("시간표의 id.\n시간표 목록에서 확인해요."),
        fields: [
          ["blocks", "수업이 놓인 요일과 교시. 아직 놓지 않았으면 null이에요."],
          ["violations", "공개하려면 고쳐야 하는 문제"],
        ],
      },
    ],
  },
];

export const ENDPOINTS = GROUPS.flatMap((group) => group.endpoints);

export const sampleOf = (endpoint: Endpoint) => JSON.stringify(samples[endpoint.path], null, 2);

/** 값을 넣은 주소. 비운 값은 뺀다. */
export function addressOf(endpoint: Endpoint, values: Record<string, string>): string {
  const inPath = endpoint.path.includes("{id}");
  const path = inPath
    ? endpoint.path.replace("{id}", encodeURIComponent(values.id ?? ""))
    : endpoint.path;
  const query = new URLSearchParams(
    endpoint.params
      .filter((param) => !(inPath && param.name === "id") && values[param.name])
      .map((param) => [param.name, values[param.name] ?? ""]),
  ).toString();
  return query ? `${path}?${query}` : path;
}

export const LANGUAGES = { curl: "curl", js: "JavaScript", python: "Python" } as const;
export type Language = keyof typeof LANGUAGES;

/** 그대로 복사해 쓸 수 있는 예제. 키와 학교 코드는 바꿔 넣을 자리로 적는다. */
export function exampleOf(language: Language, url: string): string {
  switch (language) {
    case "curl":
      return `curl "${url}" \\
  -H "Authorization: Bearer 내_API_키" \\
  -H "X-School-Code: 학교_코드"`;
    case "js":
      return `const response = await fetch("${url}", {
  headers: {
    Authorization: \`Bearer \${process.env.URANUS_API_KEY}\`,
    "X-School-Code": process.env.URANUS_SCHOOL_CODE,
  },
});
const data = await response.json();`;
    case "python":
      return `import os
import requests

response = requests.get(
    "${url}",
    headers={
        "Authorization": f"Bearer {os.environ['URANUS_API_KEY']}",
        "X-School-Code": os.environ["URANUS_SCHOOL_CODE"],
    },
)
data = response.json()`;
  }
}

/** 외부 프로그램이 받을 수 있는 오류. */
export const ERRORS: [status: number, code: string, description: string][] = [
  [400, "INVALID_REQUEST", "값이 빠졌거나 모양이 맞지 않아요."],
  [401, "INVALID_API_KEY", "키가 틀렸거나 재발급해서 바뀌었어요."],
  [403, "API_PERMISSION_REQUIRED", "학교의 승인이 필요해요. permission에 필요한 조회가 있어요."],
  [403, "API_KEY_STOPPED", "학교나 운영자가 키를 중지했어요."],
  [403, "API_KEY_SCHOOL_MISMATCH", "키를 만든 학교의 코드가 아니에요."],
  [403, "DEVELOPER_BLOCKED", "운영자가 개발자의 사용을 제한했어요."],
  [404, "SCHOOL_CODE_NOT_FOUND", "학교 코드가 틀렸거나 재발급해서 바뀌었어요."],
  [404, "NOT_FOUND", "학급이나 교사 같은 대상이 없어요."],
  [429, "API_MINUTE_LIMIT", "1분에 60번을 넘었어요."],
  [429, "API_DAILY_LIMIT", "하루에 10,000번을 넘었어요."],
  [429, "TOO_MANY_ATTEMPTS", "학교 코드를 여러 번 틀려 잠시 막혔어요."],
];
