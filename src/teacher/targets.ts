import type { Target } from "@/shared/notices";

export const isWholeGrade = (targets: Target[], grade: number) =>
  targets.some((target) => target.grade === grade && target.number === null);

/** 학년 전체를 골랐다가 한 반을 빼면 나머지 반을 고른 것으로 바꾼다. */
export function toggleClass(targets: Target[], members: Target[], picked: Target): Target[] {
  const others = targets.filter((target) => target.grade !== picked.grade);
  const current = isWholeGrade(targets, picked.grade)
    ? members
    : targets.filter((target) => target.grade === picked.grade);
  const has = current.some((target) => target.number === picked.number);
  return [
    ...others,
    ...(has ? current.filter((target) => target.number !== picked.number) : [...current, picked]),
  ];
}

export const toggleGrade = (targets: Target[], grade: number): Target[] => [
  ...targets.filter((target) => target.grade !== grade),
  ...(isWholeGrade(targets, grade) ? [] : [{ grade, number: null }]),
];
