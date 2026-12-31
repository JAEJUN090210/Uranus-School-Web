import { ActionButton, Checkbox, Chip } from "@seed-design/react";
import { Entrance } from "@uranus/shared/components/Entrance";
import { useState } from "react";
import type { Choices, Group } from "./choices";
import styles from "./Steps.module.css";

/** 이동수업마다 듣는 과목을 고른다. 고른 과목은 이 브라우저에만 저장한다. */
export function ChoiceStep(props: {
  groups: Group[];
  choices: Choices;
  onDone: (choices: Choices) => void;
  onLater: () => void;
}) {
  const { groups } = props;
  const [choices, setChoices] = useState<Choices>(() =>
    // 없어진 과목은 고르지 않은 것으로 시작한다.
    Object.fromEntries(
      groups.flatMap((group) => {
        const choice = props.choices[group.lessonId];
        return choice && group.sections.some(({ key }) => key === choice.key)
          ? [[group.lessonId, choice]]
          : [];
      }),
    ),
  );
  const count = Object.keys(choices).length;
  return (
    <Entrance
      title="어떤 과목을 듣나요?"
      description="이동수업에서 듣는 과목을 고르면 내 시간표에 맞춰 보여 드려요."
      onSubmit={() => props.onDone(choices)}
    >
      <div className={styles.scroll}>
        {groups.map((group) => (
          <fieldset key={group.lessonId} className={styles.group}>
            <legend className="t5Bold">{group.name}</legend>
            <div className={styles.options}>
              {group.sections.map(({ key, section }) => {
                const detail = [section.teachers.join(", "), section.room]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Chip.Toggle
                    key={key}
                    size="large"
                    variant="outlineStrong"
                    checked={choices[group.lessonId]?.key === key}
                    onCheckedChange={() =>
                      setChoices((current) => ({
                        ...current,
                        [group.lessonId]: { key, label: section.subject },
                      }))
                    }
                  >
                    <Checkbox.HiddenInput
                      aria-label={[group.name, section.subject, detail].filter(Boolean).join(" ")}
                    />
                    <Chip.Label>
                      {section.subject}
                      {detail && <span className={styles.detail}>{detail}</span>}
                    </Chip.Label>
                  </Chip.Toggle>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      <div className={styles.buttons}>
        <ActionButton type="button" variant="neutralWeak" size="large" onClick={props.onLater}>
          나중에 고르기
        </ActionButton>
        <ActionButton type="submit" variant="brandSolid" size="large" disabled={count === 0}>
          시간표 보기
        </ActionButton>
      </div>
    </Entrance>
  );
}
