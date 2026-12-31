import { ActionButton } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ALL_PERMISSIONS, type ApiKey, dayOf, permissionName } from "@uranus/shared/apiKeys";
import { ConfirmDialog } from "@uranus/shared/components/ConfirmDialog";
import { Notice } from "@uranus/shared/components/Notice";
import { useToast } from "@uranus/shared/components/Toast";
import { type FormEvent, useState } from "react";
import {
  deleteKey,
  type Issued,
  KEYS,
  messageOf,
  reissueKey,
  requestPermissions,
  withdrawRequest,
} from "@/portal/data";
import { StatusBadge } from "./Keys";
import styles from "./Keys.module.css";
import { NOTHING, PermissionFields, purposeErrorOf } from "./PermissionFields";
import { Usage } from "./Usage";

const FREE = ["학교와 학급 목록", "학급 시간표", "공지", "소식"];

export function KeyDetail(props: {
  apiKey: ApiKey;
  /** 운영자가 제한한 개발자인지. 삭제만 할 수 있다. */
  blocked: boolean;
  onIssued: (issued: Issued) => void;
  onDeleted: () => void;
}) {
  const { apiKey, blocked } = props;
  const reasonOf = (reason: string | null) => (reason ? `\n이유: ${reason}` : "");
  return (
    <>
      <div className={styles.group}>
        <div className={styles.title}>
          <h2 className="t7Bold">{apiKey.name}</h2>
          <StatusBadge apiKey={apiKey} blocked={blocked} />
        </div>
        <p className="t4Regular muted">
          {apiKey.school.name} · 끝자리 {apiKey.hint} · {dayOf(apiKey.createdAt)}에 만듦
        </p>
        {apiKey.operatorStop && (
          <Notice tone="critical">
            {`운영자가 이 키를 중지했어요.${reasonOf(apiKey.operatorStop.reason)}`}
          </Notice>
        )}
        {apiKey.schoolStop && (
          <Notice tone="critical">
            {`학교에서 이 키를 중지했어요.${reasonOf(apiKey.schoolStop.reason)}`}
          </Notice>
        )}
      </div>
      <Usage apiKey={apiKey} />
      <Permissions apiKey={apiKey} blocked={blocked} />
      <Manage {...props} />
    </>
  );
}

function Permissions({ apiKey, blocked }: { apiKey: ApiKey; blocked: boolean }) {
  const { request, permissions } = apiKey;
  const [asking, setAsking] = useState(false);
  const toast = useToast();
  const queries = useQueryClient();
  const withdrawing = useMutation({
    mutationFn: () => withdrawRequest(apiKey.id),
    onSuccess: () => toast("신청을 취소했어요"),
    // 그사이 학교가 처리했을 수 있으므로 실패해도 다시 받는다.
    onSettled: () => queries.invalidateQueries({ queryKey: KEYS }),
  });
  const waiting = request?.status === "PENDING";
  const more = permissions.length < ALL_PERMISSIONS.length;
  return (
    <div className={styles.group}>
      <h3 className="t6Bold">쓸 수 있는 조회</h3>
      <ul className={`t4Medium ${styles.chips}`}>
        {[...FREE, ...permissions.map(permissionName)].map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      {waiting && (
        <div className={styles.request}>
          <strong className="t5Bold">학교의 승인을 기다리고 있어요</strong>
          <span className="t4Regular">{request.permissions.map(permissionName).join(", ")}</span>
          <span className="t4Regular muted">{request.purpose}</span>
          <ActionButton
            variant="neutralWeak"
            size="small"
            loading={withdrawing.isPending}
            onClick={() => withdrawing.mutate()}
          >
            신청 취소
          </ActionButton>
        </div>
      )}
      {withdrawing.error ? <Notice tone="critical">{messageOf(withdrawing.error)}</Notice> : null}
      {request?.status === "REJECTED" && !asking && (
        <Notice tone="warning">
          {`학교에서 ${request.permissions.map(permissionName).join(", ")} 신청을 거절했어요.${
            request.reason ? `\n이유: ${request.reason}` : ""
          }`}
        </Notice>
      )}
      {!waiting && more && !blocked && !asking && (
        <div>
          <ActionButton variant="neutralWeak" size="medium" onClick={() => setAsking(true)}>
            조회 더 신청하기
          </ActionButton>
        </div>
      )}
      {asking && !waiting && <RequestForm apiKey={apiKey} onClose={() => setAsking(false)} />}
    </div>
  );
}

function RequestForm({ apiKey, onClose }: { apiKey: ApiKey; onClose: () => void }) {
  const [wanted, setWanted] = useState(NOTHING);
  const [checked, setChecked] = useState(false);
  const toast = useToast();
  const queries = useQueryClient();
  const asking = useMutation({
    mutationFn: () => requestPermissions(apiKey.id, wanted.permissions, wanted.purpose.trim()),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: KEYS });
      onClose();
      toast("학교에 신청했어요");
    },
  });
  const purposeError = purposeErrorOf(wanted);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    if (wanted.permissions.length > 0 && !purposeError && !asking.isPending) asking.mutate();
  };
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <PermissionFields
        label="신청할 조회"
        granted={apiKey.permissions}
        value={wanted}
        onChange={(value) => {
          asking.reset();
          setWanted(value);
        }}
        purposeError={checked ? purposeError : undefined}
      />
      {checked && wanted.permissions.length === 0 && (
        <Notice tone="critical">신청할 조회를 골라 주세요.</Notice>
      )}
      {asking.error ? <Notice tone="critical">{messageOf(asking.error)}</Notice> : null}
      <div className={styles.actions}>
        <ActionButton type="button" variant="neutralWeak" size="large" onClick={onClose}>
          취소
        </ActionButton>
        <ActionButton type="submit" variant="brandSolid" size="large" loading={asking.isPending}>
          신청하기
        </ActionButton>
      </div>
    </form>
  );
}

function Manage(props: {
  apiKey: ApiKey;
  blocked: boolean;
  onIssued: (issued: Issued) => void;
  onDeleted: () => void;
}) {
  const { apiKey } = props;
  const [asking, setAsking] = useState<"reissue" | "delete">();
  const toast = useToast();
  const queries = useQueryClient();
  const refresh = () => queries.invalidateQueries({ queryKey: KEYS });
  const reissuing = useMutation({
    mutationFn: () => reissueKey(apiKey.id),
    onSuccess: async (issued) => {
      setAsking(undefined);
      props.onIssued(issued);
      await refresh();
    },
  });
  const deleting = useMutation({
    mutationFn: () => deleteKey(apiKey.id),
    onSuccess: async () => {
      props.onDeleted();
      toast(`${apiKey.name}, 삭제했어요`);
      await refresh();
    },
  });
  const error = asking === "reissue" ? reissuing.error : deleting.error;
  const close = () => {
    reissuing.reset();
    deleting.reset();
    setAsking(undefined);
  };
  return (
    <div className={styles.group}>
      <h3 className="t6Bold">관리</h3>
      <div className={styles.buttons}>
        {!props.blocked && (
          <ActionButton variant="neutralWeak" size="medium" onClick={() => setAsking("reissue")}>
            재발급
          </ActionButton>
        )}
        <ActionButton variant="neutralWeak" size="medium" onClick={() => setAsking("delete")}>
          삭제
        </ActionButton>
      </div>
      {asking && (
        <ConfirmDialog
          title={asking === "reissue" ? "이 키를 재발급할까요?" : `${apiKey.name} 키를 삭제할까요?`}
          confirm={asking === "reissue" ? "재발급하기" : "삭제하기"}
          cancel="취소"
          width={360}
          pending={reissuing.isPending || deleting.isPending}
          onConfirm={() => (asking === "reissue" ? reissuing.mutate() : deleting.mutate())}
          onCancel={close}
        >
          {error ? (
            messageOf(error)
          ) : asking === "reissue" ? (
            <>
              지금 키는 바로 쓸 수 없게 돼요.
              <br />
              승인받은 조회는 그대로예요.
            </>
          ) : (
            <>
              이 키를 쓰는 프로그램이 바로 멈춰요.
              <br />
              승인받은 조회도 함께 사라져요.
            </>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
