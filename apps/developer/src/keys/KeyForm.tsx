import { ActionButton } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { fieldErrorsOf } from "@uranus/shared/errors";
import { type FormEvent, useState } from "react";
import { createKey, type Issued, KEYS, messageOf } from "@/portal/data";
import styles from "./Keys.module.css";
import { NOTHING, PermissionFields, purposeErrorOf } from "./PermissionFields";

export function KeyForm(props: { onCreated: (issued: Issued) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [wanted, setWanted] = useState(NOTHING);
  const [checked, setChecked] = useState(false);
  const queries = useQueryClient();
  const creating = useMutation({
    mutationFn: () =>
      createKey({
        name: name.trim(),
        schoolCode: schoolCode.trim(),
        permissions: wanted.permissions,
        purpose: wanted.purpose.trim(),
      }),
    onSuccess: async (issued) => {
      // 목록을 다시 받지 못해도 한 번뿐인 키는 반드시 보여준다.
      props.onCreated(issued);
      await queries.invalidateQueries({ queryKey: KEYS });
    },
  });
  const wrongCode =
    (creating.error as { code?: string } | null)?.code === "SCHOOL_CODE_NOT_FOUND"
      ? messageOf(creating.error)
      : undefined;
  const errors = fieldErrorsOf(creating.error);
  const purposeError = purposeErrorOf(wanted);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    if (name.trim() && schoolCode.trim() && !purposeError && !creating.isPending) creating.mutate();
  };
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h2 className="t7Bold">키 만들기</h2>
      <FormField
        label="이름"
        description="예: 우리 반 시간표 위젯"
        error={checked && !name.trim() ? "이름을 입력해 주세요." : errors.name}
        value={name}
        onValueChange={(value) => {
          creating.reset();
          setName(value);
        }}
        autoComplete="off"
        maxLength={50}
        autoFocus
      />
      <FormField
        label="학교 코드"
        error={checked && !schoolCode.trim() ? "학교 코드를 입력해 주세요." : wrongCode}
        value={schoolCode}
        onValueChange={(value) => {
          creating.reset();
          setSchoolCode(value.toUpperCase());
        }}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={20}
      />
      <PermissionFields
        label="학교의 승인이 필요한 조회 (선택)"
        value={wanted}
        onChange={(value) => {
          creating.reset();
          setWanted(value);
        }}
        purposeError={checked ? purposeError : undefined}
      />
      {creating.error && !wrongCode && !errors.name ? (
        <Notice tone="critical">{messageOf(creating.error)}</Notice>
      ) : null}
      <div className={styles.actions}>
        <ActionButton type="button" variant="neutralWeak" size="large" onClick={props.onCancel}>
          취소
        </ActionButton>
        <ActionButton type="submit" variant="brandSolid" size="large" loading={creating.isPending}>
          만들기
        </ActionButton>
      </div>
    </form>
  );
}
