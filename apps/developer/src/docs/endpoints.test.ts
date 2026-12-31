import { ALL_PERMISSIONS } from "@uranus/shared/apiKeys";
import { expect, test } from "vitest";
import { addressOf, ENDPOINTS, exampleOf, GROUPS, LANGUAGES, type Language } from "./endpoints";
import samples from "./samples.json";

const find = (id: string) => {
  const endpoint = ENDPOINTS.find((item) => item.id === id);
  if (!endpoint) throw new Error(id);
  return endpoint;
};

test("모든 조회를 한 번씩 설명한다", () => {
  expect(ENDPOINTS.map((item) => item.path).toSorted()).toEqual(Object.keys(samples).toSorted());
  expect(new Set(ENDPOINTS.map((item) => item.id)).size).toBe(ENDPOINTS.length);
  // 사유는 따로 조회하지 않고 바뀐 수업에 담긴다.
  expect(GROUPS.flatMap((group) => group.permission ?? []).toSorted()).toEqual(
    ALL_PERMISSIONS.filter((item) => item !== "CHANGE_REASONS").toSorted(),
  );
});

test("설명한 응답 값은 실제 응답에 있다", () => {
  for (const endpoint of ENDPOINTS) {
    const text = JSON.stringify(samples[endpoint.path]);
    for (const [names] of endpoint.fields) {
      for (const name of names.split(", ")) {
        expect(text, `${endpoint.id}의 ${name}`).toContain(`"${name}"`);
      }
    }
  }
});

test("값을 주소에 넣는다", () => {
  expect(addressOf(find("class-timetable"), { grade: "1", number: "2", date: "" })).toBe(
    "/timetable?grade=1&number=2",
  );
  expect(addressOf(find("teacher-timetable"), { id: "a/b", date: "2027-01-04" })).toBe(
    "/teachers/a%2Fb/timetable?date=2027-01-04",
  );
  expect(addressOf(find("settings"), { grade: "1" })).toBe("/settings");
});

test("예제마다 주소와 두 헤더가 있다", () => {
  for (const language of Object.keys(LANGUAGES) as Language[]) {
    const example = exampleOf(language, "https://api.test/school");
    expect(example).toContain("https://api.test/school");
    expect(example).toContain("Authorization");
    expect(example).toContain("X-School-Code");
  }
});
