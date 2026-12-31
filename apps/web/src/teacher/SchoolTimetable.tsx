import { IconChevronLeftLine, IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { ActionButton, Icon, SegmentedControl } from "@seed-design/react";
import { Notice } from "@uranus/shared/components/Notice";
import { Picker } from "@uranus/shared/components/SelectField";
import { messageOf } from "@uranus/shared/errors";
import { useState } from "react";
import { storage } from "@/shared/saved";
import type { View } from "@/shared/week";
import { type Directory, useDirectory } from "./data";
import { useIsAdmin, useMe } from "./me";
import screen from "./Screen.module.css";
import { WeekView } from "./WeekView";

const VIEWS: [View, string][] = [
  ["class", "학급"],
  ["teacher", "교사"],
  ["room", "교실"],
];

interface Target {
  view: View;
  /** 학급은 "1-2", 교사와 교실은 id이다. */
  value: string | undefined;
}

function optionsOf(directory: Directory, view: View): { value: string; label: string }[] {
  if (view === "class") {
    return directory.classes
      .map(({ grade, number }) => `${grade}-${number}`)
      .map((name) => ({ value: name, label: name }));
  }
  return (view === "teacher" ? directory.teachers : directory.rooms).map(({ id, name }) => ({
    value: id,
    label: name,
  }));
}

function queryOf(view: View, value: string): string {
  if (view === "teacher") return `teacherId=${value}`;
  if (view === "room") return `roomId=${value}`;
  const [grade, number] = value.split("-");
  return `grade=${grade}&number=${number}`;
}

const nameOf = (view: View, label: string) => {
  if (view === "teacher") return `${label} 선생님`;
  if (view === "room") return label;
  const [grade, number] = label.split("-");
  return `${grade}학년 ${number}반`;
};

/** 같은 학교의 학급, 교사, 교실 시간표. 마지막에 본 것을 다음에도 보여준다. */
export function SchoolTimetable() {
  const storageKey = `view-target:${useMe().id}`;
  const admin = useIsAdmin();
  const directory = useDirectory();
  const [target, setTarget] = useState<Target>(() => {
    const [view, value] = (storage.get(storageKey) ?? "").split("|");
    const known = VIEWS.find(([name]) => name === view);
    return known ? { view: known[0], value } : { view: "class", value: undefined };
  });
  const change = (view: View, value: string | undefined) => {
    storage.set(storageKey, `${view}|${value ?? ""}`);
    setTarget({ view, value });
  };

  const { view } = target;
  const options = directory.data ? optionsOf(directory.data, view) : [];
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === target.value),
  );
  const option = options[index];
  const step = (offset: number) => change(view, options[index + offset]?.value);

  return (
    <WeekView
      heading="학교 시간표"
      guide={admin ? "시간표 편성, 대강, 학교 설정은 PC의 교사용 앱에서 할 수 있어요." : undefined}
      name={option && nameOf(view, option.label)}
      view={view}
      query={option && queryOf(view, option.value)}
      tools={
        <>
          <div className={screen.views}>
            <SegmentedControl.Root
              aria-label="보기 방식"
              value={view}
              onValueChange={(next) => change(next as View, undefined)}
            >
              <SegmentedControl.Indicator />
              {VIEWS.map(([value, label]) => (
                <SegmentedControl.Item key={value} value={value}>
                  <SegmentedControl.ItemHiddenInput />
                  {label}
                </SegmentedControl.Item>
              ))}
            </SegmentedControl.Root>
          </div>
          {option && (
            <div className={screen.target}>
              <ActionButton
                variant="ghost"
                size="small"
                layout="iconOnly"
                aria-label="이전"
                disabled={index === 0}
                onClick={() => step(-1)}
              >
                <Icon svg={<IconChevronLeftLine />} />
              </ActionButton>
              <Picker
                size="medium"
                aria-label="시간표 고르기"
                value={option.value}
                options={options}
                onValueChange={(value) => change(view, value)}
              />
              <ActionButton
                variant="ghost"
                size="small"
                layout="iconOnly"
                aria-label="다음"
                disabled={index === options.length - 1}
                onClick={() => step(1)}
              >
                <Icon svg={<IconChevronRightLine />} />
              </ActionButton>
            </div>
          )}
        </>
      }
      empty={
        directory.error && !directory.data ? (
          <Notice tone="critical">{messageOf(directory.error)}</Notice>
        ) : directory.data && options.length === 0 ? (
          <p className={`t5Regular ${screen.empty}`}>아직 볼 수 있는 시간표가 없어요.</p>
        ) : undefined
      }
    />
  );
}
