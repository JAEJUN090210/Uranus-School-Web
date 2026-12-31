import { ActionButton, Checkbox, Chip } from "@seed-design/react";
import { useMutation } from "@tanstack/react-query";
import { Entrance } from "@uranus/shared/components/Entrance";
import { Notice } from "@uranus/shared/components/Notice";
import { useState } from "react";
import { currentMonday } from "@/shared/week";
import { messageOf, type School } from "./api";
import { type Group, groupsOf } from "./choices";
import { fetchWeek } from "./data";
import type { Profile } from "./profile";
import styles from "./Steps.module.css";

/** 학년과 반을 고른다. 이동수업이 있으면 다음에 과목을 고른다. */
export function ClassStep(props: {
  code: string;
  school: School;
  /** 지금 보고 있는 반. */
  current: Profile | undefined;
  onPicked: (profile: Profile, groups: Group[]) => void;
  onBack: () => void;
}) {
  const { code, school, current } = props;
  const [picked, setPicked] = useState<string | undefined>(
    current && `${current.grade}-${current.number}`,
  );
  const grades = [...new Set(school.classes.map((item) => item.grade))];
  const picking = useMutation({
    mutationFn: async () => {
      const [grade = 0, number = 0] = (picked ?? "").split("-").map(Number);
      const same = current?.grade === grade && current.number === number;
      const week = await fetchWeek(code, { grade, number }, currentMonday(new Date()));
      const choices = same ? current.choices : {};
      return {
        profile: { code, school: school.name, grade, number, choices },
        groups: groupsOf(week),
      };
    },
    onSuccess: ({ profile, groups }) => props.onPicked(profile, groups),
  });
  return (
    <Entrance
      title="몇 학년 몇 반인가요?"
      description={`${school.name}의 시간표를 보여 드릴게요.`}
      onSubmit={() => picked && !picking.isPending && picking.mutate()}
    >
      {picking.error ? <Notice tone="critical">{messageOf(picking.error)}</Notice> : null}
      {school.classes.length === 0 && (
        <p className="t5Regular muted">아직 등록된 반이 없어요. 나중에 다시 확인해 주세요.</p>
      )}
      <div className={styles.scroll}>
        {grades.map((grade) => (
          <fieldset key={grade} className={styles.group}>
            <legend className="t5Bold">{grade}학년</legend>
            <div className={styles.chips}>
              {school.classes
                .filter((item) => item.grade === grade)
                .map(({ number }) => {
                  const value = `${grade}-${number}`;
                  return (
                    <Chip.Toggle
                      key={value}
                      size="large"
                      variant="outlineStrong"
                      checked={picked === value}
                      onCheckedChange={() => setPicked(value)}
                    >
                      <Checkbox.HiddenInput aria-label={`${grade}학년 ${number}반`} />
                      <Chip.Label>{number}반</Chip.Label>
                    </Chip.Toggle>
                  );
                })}
            </div>
          </fieldset>
        ))}
      </div>
      <div className={styles.buttons}>
        <ActionButton type="button" variant="neutralWeak" size="large" onClick={props.onBack}>
          이전
        </ActionButton>
        <ActionButton
          type="submit"
          variant="brandSolid"
          size="large"
          loading={picking.isPending}
          disabled={!picked}
        >
          다음
        </ActionButton>
      </div>
    </Entrance>
  );
}
