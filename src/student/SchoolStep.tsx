import { ActionButton } from "@seed-design/react";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Entrance } from "@/components/Entrance";
import { FormField } from "@/components/FormField";
import { messageOf, request, type School } from "./api";
import styles from "./Steps.module.css";

/** 학교 코드를 입력한다. 이름이나 학번은 묻지 않는다. */
export function SchoolStep(props: {
  initial: string;
  onFound: (code: string, school: School) => void;
  /** 이미 보던 시간표가 있으면 돌아갈 수 있다. */
  onCancel: (() => void) | undefined;
}) {
  const [code, setCode] = useState(props.initial);
  const [empty, setEmpty] = useState(false);
  const finding = useMutation({
    mutationFn: () => request<School>(code, "/school"),
    onSuccess: (school) => props.onFound(code, school),
  });
  const submit = () => {
    setEmpty(!code);
    if (code && !finding.isPending) finding.mutate();
  };
  return (
    <Entrance
      title="우리 학교 시간표"
      description="선생님께 받은 학교 코드를 입력해 주세요."
      onSubmit={submit}
      corner={<Link href="/teacher">교사 로그인</Link>}
    >
      <FormField
        label="학교 코드"
        autoFocus
        autoComplete="off"
        maxLength={8}
        value={code}
        onValueChange={(next) => {
          finding.reset();
          setEmpty(false);
          setCode(next.replace(/[^A-Za-z0-9]/g, "").toUpperCase());
        }}
        description="이름이나 학번은 필요하지 않아요."
        error={
          empty
            ? "학교 코드를 입력해 주세요."
            : finding.error
              ? messageOf(finding.error)
              : undefined
        }
      />
      <div className={styles.buttons}>
        {props.onCancel && (
          <ActionButton type="button" variant="neutralWeak" size="large" onClick={props.onCancel}>
            취소
          </ActionButton>
        )}
        <ActionButton type="submit" variant="brandSolid" size="large" loading={finding.isPending}>
          다음
        </ActionButton>
      </div>
    </Entrance>
  );
}
