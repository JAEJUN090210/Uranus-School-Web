import { ActionButton, Badge } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ConfirmDialog } from "@uranus/shared/components/ConfirmDialog";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { useToast } from "@uranus/shared/components/Toast";
import { fieldErrorsOf, messageOf } from "@uranus/shared/errors";
import { type FormEvent, useState } from "react";
import {
  type Admin,
  type Issued,
  issueAdmin,
  loginIdError,
  resetPassword,
  type School,
  type Status,
  setActive,
  statusOf,
  useAdmins,
} from "./data";
import styles from "./Operator.module.css";
import { PasswordDialog } from "./PasswordDialog";

const STATUS: Record<
  Status,
  { label: string; tone: "neutral" | "informative" | "positive" | "critical" }
> = {
  waiting: { label: "첫 로그인 전", tone: "informative" },
  active: { label: "사용 중", tone: "positive" },
  locked: { label: "잠김", tone: "critical" },
  inactive: { label: "사용 중지", tone: "neutral" },
};

/** 학교 코드와 학교 관리자 계정. */
export function SchoolDetail({ school }: { school: School }) {
  const admins = useAdmins(school.id);
  const [issued, setIssued] = useState<Issued>();
  return (
    <>
      <div className={styles.school}>
        <h2 className="t7Bold">{school.name}</h2>
        <p className="t5Regular">
          <span className="muted">학교 코드</span> <strong>{school.code}</strong>
        </p>
      </div>
      <div className={styles.group}>
        <h3 className="t6Bold">학교 관리자</h3>
        {admins.error ? <Notice tone="critical">{messageOf(admins.error)}</Notice> : null}
        {admins.data?.length === 0 && (
          <p className="t4Regular muted">
            아직 관리자가 없어요. 아래에서 계정을 발급하면 학교가 PC 앱에서 시작할 수 있어요.
          </p>
        )}
        <ul className={styles.admins}>
          {admins.data?.map((admin) => (
            <AdminRow key={admin.id} school={school} admin={admin} onIssued={setIssued} />
          ))}
        </ul>
      </div>
      <IssueForm school={school} onIssued={setIssued} />
      {issued && (
        <PasswordDialog school={school} issued={issued} onClose={() => setIssued(undefined)} />
      )}
    </>
  );
}

type Action = "reset" | "stop";

function AdminRow(props: { school: School; admin: Admin; onIssued: (issued: Issued) => void }) {
  const { school, admin } = props;
  const { label, tone } = STATUS[statusOf(admin)];
  const [asking, setAsking] = useState<Action>();
  const toast = useToast();
  const queries = useQueryClient();
  const reset = useMutation({
    mutationFn: () => resetPassword(school.id, admin.id),
    onSuccess: async (issued) => {
      setAsking(undefined);
      props.onIssued(issued);
      await queries.invalidateQueries();
    },
  });
  const change = useMutation({
    mutationFn: (active: boolean) => setActive(school.id, admin.id, active),
    onSuccess: async (saved) => {
      setAsking(undefined);
      await queries.invalidateQueries();
      toast(saved.active ? "다시 사용할 수 있어요" : "계정 사용을 중지했어요");
    },
  });
  const pending = reset.isPending || change.isPending;
  const error = reset.error ?? change.error;
  const close = () => {
    reset.reset();
    change.reset();
    setAsking(undefined);
  };
  return (
    <li>
      <div className={styles.admin}>
        <span>
          <strong className="t5Bold">{admin.name}</strong>
          <span className="t4Regular muted">{admin.loginId}</span>
        </span>
        <Badge.Root variant="weak" size="large" tone={tone}>
          <Badge.Label>{label}</Badge.Label>
        </Badge.Root>
      </div>
      <div className={styles.buttons}>
        {admin.active ? (
          <>
            <ActionButton
              variant="neutralWeak"
              size="small"
              aria-label={`${admin.name} 비밀번호 초기화`}
              onClick={() => setAsking("reset")}
            >
              비밀번호 초기화
            </ActionButton>
            <ActionButton
              variant="neutralWeak"
              size="small"
              aria-label={`${admin.name} 사용 중지`}
              onClick={() => setAsking("stop")}
            >
              사용 중지
            </ActionButton>
          </>
        ) : (
          <ActionButton
            variant="neutralWeak"
            size="small"
            aria-label={`${admin.name} 다시 사용`}
            loading={change.isPending}
            onClick={() => change.mutate(true)}
          >
            다시 사용
          </ActionButton>
        )}
      </div>
      {!asking && error ? <Notice tone="critical">{messageOf(error)}</Notice> : null}
      {asking && (
        <ConfirmDialog
          title={
            asking === "reset"
              ? `${admin.name} 님의 비밀번호를 초기화할까요?`
              : `${admin.name} 님의 계정을 중지할까요?`
          }
          confirm={asking === "reset" ? "초기화하기" : "중지하기"}
          cancel="취소"
          width={312}
          pending={pending}
          onConfirm={() => (asking === "reset" ? reset.mutate() : change.mutate(false))}
          onCancel={close}
        >
          {error
            ? messageOf(error)
            : asking === "reset"
              ? "모든 기기에서 로그아웃되고 새 임시 비밀번호가 만들어져요."
              : "모든 기기에서 로그아웃되고, 다시 사용하게 할 때까지 로그인할 수 없어요."}
        </ConfirmDialog>
      )}
    </li>
  );
}

function IssueForm(props: { school: School; onIssued: (issued: Issued) => void }) {
  const [name, setName] = useState("");
  const [loginId, setLoginId] = useState("");
  const [checked, setChecked] = useState(false);
  const queries = useQueryClient();
  const issuing = useMutation({
    mutationFn: () => issueAdmin(props.school.id, { loginId: loginId.trim(), name: name.trim() }),
    onSuccess: async (issued) => {
      setName("");
      setLoginId("");
      setChecked(false);
      props.onIssued(issued);
      await queries.invalidateQueries();
    },
  });
  const errors = fieldErrorsOf(issuing.error);
  const taken = (issuing.error as { code?: string } | null)?.code === "LOGIN_ID_TAKEN";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    if (name.trim() && !loginIdError(loginId.trim()) && !issuing.isPending) issuing.mutate();
  };
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h3 className="t6Bold">관리자 계정 발급</h3>
      <FormField
        label="이름"
        error={checked && !name.trim() ? "이름을 입력해 주세요." : errors.name}
        value={name}
        onValueChange={(value) => {
          issuing.reset();
          setName(value);
        }}
        autoComplete="off"
        maxLength={50}
      />
      <FormField
        label="아이디"
        description="영문, 숫자, 점, 밑줄, 하이픈으로 4~30자"
        error={
          taken
            ? messageOf(issuing.error)
            : checked
              ? (loginIdError(loginId.trim()) ?? errors.loginId)
              : undefined
        }
        value={loginId}
        onValueChange={(value) => {
          issuing.reset();
          setLoginId(value);
        }}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={30}
      />
      {issuing.error && !taken && Object.keys(errors).length === 0 ? (
        <Notice tone="critical">{messageOf(issuing.error)}</Notice>
      ) : null}
      <ActionButton type="submit" variant="brandSolid" size="large" loading={issuing.isPending}>
        계정 발급하기
      </ActionButton>
    </form>
  );
}
