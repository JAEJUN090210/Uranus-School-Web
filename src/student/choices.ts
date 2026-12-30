import type { Lesson, Section, Week } from "@/shared/week";

/** 이동수업마다 고른 분반. key는 분반을, label은 고른 과목 이름을 나타낸다. */
export type Choices = Record<string, { key: string; label: string }>;

/** 학생이 과목을 골라야 하는 이동수업. */
export interface Group {
  lessonId: string;
  name: string;
  sections: { key: string; section: Section }[];
}

/**
 * 같은 과목의 분반이 둘일 수 있어 몇 번째인지도 함께 적는다.
 * 새 시간표를 공개해도 과목이 그대로면 같은 값이 된다.
 */
const withKeys = (sections: Section[]) =>
  sections.map((section, index) => {
    const order = sections
      .slice(0, index)
      .filter((other) => other.subjectId === section.subjectId).length;
    return { key: `${section.subjectId}:${order}`, section };
  });

const needsChoice = (lesson: Lesson) => lesson.sections.length > 1;

export function groupsOf(week: Week): Group[] {
  const groups = new Map<string, Group>();
  for (const lesson of week.days.flatMap((day) => day.lessons)) {
    if (!needsChoice(lesson) || groups.has(lesson.lessonId)) continue;
    groups.set(lesson.lessonId, {
      lessonId: lesson.lessonId,
      name: lesson.name ?? "이동수업",
      sections: withKeys(lesson.sections),
    });
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

/** missing은 아직 고르지 않은 묶음, lost는 골랐던 과목이 없어진 묶음이다. */
export function checkChoices(groups: Group[], choices: Choices) {
  const missing = groups.filter((group) => !choices[group.lessonId]);
  const lost = groups.filter((group) => {
    const choice = choices[group.lessonId];
    return choice && !group.sections.some(({ key }) => key === choice.key);
  });
  return { missing, lost };
}

/** 고른 이동수업은 그 과목으로 바꾼다. 고르지 않은 것은 묶음 이름과 과목 목록을 그대로 둔다. */
export function applyChoices(week: Week, choices: Choices): Week {
  return {
    days: week.days.map((day) => ({
      ...day,
      lessons: day.lessons.map((lesson) => {
        const choice = needsChoice(lesson) ? choices[lesson.lessonId] : undefined;
        const chosen = withKeys(lesson.sections).find(({ key }) => key === choice?.key);
        return chosen ? { ...lesson, name: null, sections: [chosen.section] } : lesson;
      }),
    })),
  };
}
