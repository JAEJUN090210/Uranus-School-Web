import { ActionButton, Checkbox, Chip } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import { CheckField } from "@uranus/shared/components/CheckField";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice as Alert } from "@uranus/shared/components/Notice";
import { TextAreaField } from "@uranus/shared/components/TextAreaField";
import { useToast } from "@uranus/shared/components/Toast";
import { messageOf } from "@uranus/shared/errors";
import { type FormEvent, useState } from "react";
import type { Notice, Target } from "@/shared/notices";
import { useDirectory } from "./data";
import { useIsAdmin } from "./me";
import styles from "./Notices.module.css";
import screen from "./Screen.module.css";
import { isWholeGrade, toggleClass, toggleGrade } from "./targets";
import { useGuard, useUnsaved } from "./UnsavedGuard";

const TITLE = 100;
const BODY = 2000;

/** 공지를 쓰거나 고친다. notice가 없으면 새로 쓴다. */
export function NoticeForm(props: {
  notice: Notice | undefined;
  onSaved: (id: string) => void;
  onCancel: () => void;
}) {
  const { notice } = props;
  const admin = useIsAdmin();
  const { leave } = useGuard();
  const [initial] = useState(() => ({
    title: notice?.title ?? "",
    body: notice?.body ?? "",
    wholeSchool: notice?.wholeSchool ?? false,
    targets: notice?.targets ?? [],
  }));
  const [draft, setDraft] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const toast = useToast();
  const queries = useQueryClient();
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  useUnsaved(dirty);

  const saving = useMutation({
    mutationFn: () => {
      const body = { ...draft, targets: draft.wholeSchool ? [] : draft.targets };
      return notice
        ? request<Notice>("PUT", `/teacher/notices/${notice.id}`, body)
        : request<Notice>("POST", "/teacher/notices", body);
    },
    onSuccess: async (saved) => {
      await queries.invalidateQueries();
      props.onSaved(saved.id);
      toast(notice ? "공지를 고쳤어요" : "공지를 올렸어요");
    },
  });
  const change = (part: Partial<typeof draft>) => {
    saving.reset();
    setDraft((current) => ({ ...current, ...part }));
  };
  const errors = submitted
    ? {
        title: draft.title.trim() ? undefined : "제목을 써 주세요.",
        body: draft.body.trim() ? undefined : "내용을 써 주세요.",
        targets:
          draft.wholeSchool || draft.targets.length > 0
            ? undefined
            : "공지를 볼 학년이나 반을 골라 주세요.",
      }
    : {};
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const ready =
      draft.title.trim() && draft.body.trim() && (draft.wholeSchool || draft.targets.length > 0);
    if (ready && !saving.isPending) saving.mutate();
  };

  return (
    <form className={`${screen.form} ${styles.form}`} onSubmit={submit} noValidate>
      <h2 className="t6Bold">{notice ? "공지 고치기" : "공지 쓰기"}</h2>
      <p className="t4Regular muted">
        학교 코드를 아는 사람은 누구나 볼 수 있어요.
        <br />
        학생의 이름이나 연락처 같은 개인정보는 쓰지 마세요.
      </p>
      <fieldset className={screen.group}>
        <legend className="t5Medium">대상</legend>
        {admin && (
          <CheckField
            label="학교 전체"
            checked={draft.wholeSchool}
            onCheckedChange={(wholeSchool) => change({ wholeSchool })}
          />
        )}
        {!draft.wholeSchool && (
          <TargetChips value={draft.targets} onValueChange={(targets) => change({ targets })} />
        )}
        {errors.targets && (
          <p className={`t4Regular ${screen.error}`} role="alert">
            {errors.targets}
          </p>
        )}
      </fieldset>
      <FormField
        label="제목"
        maxLength={TITLE}
        value={draft.title}
        onValueChange={(title) => change({ title })}
        error={errors.title}
      />
      <TextAreaField
        label="내용"
        maxLength={BODY}
        value={draft.body}
        onValueChange={(body) => change({ body })}
        error={errors.body}
      />
      {saving.error ? <Alert tone="critical">{messageOf(saving.error)}</Alert> : null}
      <div className={screen.actions}>
        <ActionButton
          type="button"
          variant="neutralWeak"
          size="large"
          onClick={() => leave(props.onCancel)}
        >
          취소
        </ActionButton>
        <ActionButton
          type="submit"
          variant="brandSolid"
          size="large"
          loading={saving.isPending}
          disabled={notice !== undefined && !dirty}
        >
          {notice ? "저장하기" : "올리기"}
        </ActionButton>
      </div>
    </form>
  );
}

/** 학년 전체나 반을 여러 개 고른다. */
function TargetChips(props: { value: Target[]; onValueChange: (targets: Target[]) => void }) {
  const { value, onValueChange } = props;
  const classes = useDirectory().data?.classes ?? [];
  const grades = [...new Set(classes.map((item) => item.grade))];
  return grades.map((grade) => {
    const members = classes.filter((item) => item.grade === grade);
    const whole = isWholeGrade(value, grade);
    return (
      <div key={grade} className={screen.chips}>
        <Chip.Toggle
          size="small"
          variant="solid"
          checked={whole}
          onCheckedChange={() => onValueChange(toggleGrade(value, grade))}
        >
          <Checkbox.HiddenInput />
          <Chip.Label>{grade}학년 전체</Chip.Label>
        </Chip.Toggle>
        {members.map((item) => (
          <Chip.Toggle
            key={item.number}
            size="small"
            variant="outlineStrong"
            checked={
              whole ||
              value.some((target) => target.grade === grade && target.number === item.number)
            }
            onCheckedChange={() => onValueChange(toggleClass(value, members, item))}
          >
            <Checkbox.HiddenInput />
            <Chip.Label>
              {grade}-{item.number}
            </Chip.Label>
          </Chip.Toggle>
        ))}
      </div>
    );
  });
}
