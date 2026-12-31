import { ActionButton, Badge, Dialog, Portal, ResponsivePair } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { useToast } from "@uranus/shared/components/Toast";
import { messageOf } from "@uranus/shared/errors";
import { type FormEvent, useState } from "react";
import { placeOf } from "@/shared/labels";
import { useNow } from "@/shared/useNow";
import styles from "./Changes.module.css";
import screen from "./Screen.module.css";
import { isPending, type Status, type Swap } from "./swaps";

const STATUS: Record<
  Status,
  { label: string; tone: "neutral" | "warning" | "informative" | "positive" | "critical" }
> = {
  PEER_PENDING: { label: "상대 확인 대기", tone: "warning" },
  ADMIN_PENDING: { label: "관리자 승인 대기", tone: "informative" },
  APPLIED: { label: "반영됨", tone: "positive" },
  REJECTED: { label: "거절됨", tone: "critical" },
  RETURNED: { label: "반려됨", tone: "critical" },
  CANCELLED: { label: "취소됨", tone: "neutral" },
  EXPIRED: { label: "기한 지남", tone: "neutral" },
};

export function StatusBadge({ status }: { status: Status }) {
  const { label, tone } = STATUS[status];
  return (
    <Badge.Root variant="weak" size="large" tone={tone}>
      <Badge.Label>{label}</Badge.Label>
    </Badge.Root>
  );
}

type Action = "acceptance" | "rejection" | "withdrawal" | "approval" | "return" | "cancellation";

/** 이유를 물은 뒤에 하는 일. */
const ASKING: Partial<Record<Action, { title: string; text: string; confirm: string }>> = {
  rejection: {
    title: "요청을 거절할까요?",
    text: "요청한 선생님이 이유를 볼 수 있어요.",
    confirm: "거절하기",
  },
  return: {
    title: "요청을 반려할까요?",
    text: "두 선생님이 이유를 볼 수 있어요.",
    confirm: "반려하기",
  },
  cancellation: {
    title: "교체를 되돌릴까요?",
    text: "두 수업이 원래 시간으로 돌아가요.",
    confirm: "되돌리기",
  },
};

const DONE: Partial<Record<Action, string>> = {
  rejection: "요청을 거절했어요",
  withdrawal: "요청을 취소했어요",
  return: "요청을 반려했어요",
  cancellation: "교체를 되돌렸어요",
};

/** 요청 하나의 내용과 지금 할 수 있는 일. */
export function SwapDetail(props: {
  swap: Swap;
  teacherId: string | null | undefined;
  admin: boolean;
}) {
  const { swap, teacherId, admin } = props;
  const now = useNow();
  const toast = useToast();
  const queries = useQueryClient();
  const [asking, setAsking] = useState<Action>();
  const received = swap.peer.teacher.id === teacherId;
  const sent = swap.requester.teacher.id === teacherId;

  const acting = useMutation({
    mutationFn: ({ action, note }: { action: Action; note?: string }) => {
      const admin = ["approval", "return", "cancellation"].includes(action);
      return request<Swap>(
        "POST",
        `/teacher${admin ? "/admin" : ""}/swaps/${swap.id}/${action}`,
        ASKING[action] ? { note: note ?? "" } : undefined,
      );
    },
    onSuccess: async (saved, { action }) => {
      setAsking(undefined);
      await queries.invalidateQueries();
      if (DONE[action]) return toast(DONE[action]);
      // 수락하거나 승인했는데 그사이 시간표가 바뀌었으면 서버가 취소한다.
      if (saved.status === "CANCELLED") {
        return toast("그사이 시간표가 바뀌어서 교체하지 못했어요", "critical");
      }
      toast(
        saved.status === "APPLIED"
          ? "교체를 시간표에 반영했어요"
          : "수락했어요. 관리자가 승인하면 시간표에 반영돼요",
      );
    },
    onError: () => queries.invalidateQueries(),
  });
  const act = (action: Action) => {
    acting.reset();
    if (ASKING[action]) setAsking(action);
    else acting.mutate({ action });
  };

  const [secondary, primary]: [[Action, string]?, [Action, string]?] =
    received && swap.status === "PEER_PENDING"
      ? [
          ["rejection", "거절하기"],
          ["acceptance", "수락하기"],
        ]
      : admin && swap.status === "ADMIN_PENDING"
        ? [
            ["return", "반려하기"],
            ["approval", "승인하기"],
          ]
        : sent && isPending(swap)
          ? [["withdrawal", "요청 취소"]]
          : admin && swap.status === "APPLIED" && new Date(swap.expiresAt) > now
            ? [["cancellation", "교체 되돌리기"]]
            : [];
  // 요청한 관리자가 직접 승인할 수도, 취소할 수도 있다.
  const withdrawable = primary && sent && isPending(swap);

  return (
    <>
      <div className={styles.heading}>
        <h2 className="t6Bold">교체 내용</h2>
        <StatusBadge status={swap.status} />
      </div>
      <dl className={`t4Regular ${styles.details}`}>
        {[swap.requester, swap.peer].map((side, index) => (
          <div key={side.blockId} className={styles.pair}>
            <dt>{index === 0 ? "요청한 교사" : "상대 교사"}</dt>
            <dd>
              {side.teacher.name} · {side.classes.join(", ")} {side.lesson}
              <br />
              {placeOf(side)} → {placeOf(index === 0 ? swap.peer : swap.requester)}
            </dd>
          </div>
        ))}
        <div className={styles.pair}>
          <dt>사유</dt>
          <dd>{swap.reason}</dd>
        </div>
        {swap.note && (
          <div className={styles.pair}>
            <dt>{swap.status === "CANCELLED" ? "취소한 이유" : "이유"}</dt>
            <dd>{swap.note}</dd>
          </div>
        )}
      </dl>
      {acting.error && !asking ? <Notice tone="critical">{messageOf(acting.error)}</Notice> : null}
      {(secondary || primary) && (
        <div className={screen.actions}>
          {withdrawable && (
            <ActionButton
              variant="neutralWeak"
              size="large"
              disabled={acting.isPending}
              onClick={() => act("withdrawal")}
            >
              요청 취소
            </ActionButton>
          )}
          {secondary && (
            <ActionButton
              variant="neutralWeak"
              size="large"
              disabled={acting.isPending}
              onClick={() => act(secondary[0])}
            >
              {secondary[1]}
            </ActionButton>
          )}
          {primary && (
            <ActionButton
              variant="brandSolid"
              size="large"
              loading={acting.isPending}
              onClick={() => act(primary[0])}
            >
              {primary[1]}
            </ActionButton>
          )}
        </div>
      )}
      {asking && (
        <NoteDialog
          {...(ASKING[asking] as { title: string; text: string; confirm: string })}
          error={acting.error ? undoError(acting.error) : undefined}
          pending={acting.isPending}
          onConfirm={(note) => acting.mutate({ action: asking, note })}
          onClose={() => {
            acting.reset();
            setAsking(undefined);
          }}
        />
      )}
    </>
  );
}

/** 되돌릴 때는 원래 시간에 새로 맡은 수업이 있어서 안 될 수 있다. */
const undoError = (error: unknown) =>
  (error as { code?: string }).code === "NOT_SWAPPABLE"
    ? "원래 시간에 새로 맡은 수업이 있어서 되돌릴 수 없어요."
    : messageOf(error);

function NoteDialog(props: {
  title: string;
  text: string;
  confirm: string;
  error: string | undefined;
  pending: boolean;
  onConfirm: (note: string) => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!props.pending) props.onConfirm(note.trim());
  };
  return (
    <Dialog.Root open onOpenChange={(open) => !open && !props.pending && props.onClose()}>
      <Portal>
        <Dialog.Positioner>
          <Dialog.Backdrop />
          <Dialog.Content asChild>
            <form className={screen.dialog} onSubmit={submit} noValidate>
              <Dialog.Header>
                <Dialog.Title>{props.title}</Dialog.Title>
                <Dialog.Description>{props.text}</Dialog.Description>
              </Dialog.Header>
              <Dialog.Body>
                <FormField
                  label="이유"
                  maxLength={200}
                  value={note}
                  onValueChange={setNote}
                  description="쓰지 않아도 돼요."
                  error={props.error}
                />
              </Dialog.Body>
              <Dialog.Footer>
                <ResponsivePair gap="x2">
                  <ActionButton
                    type="button"
                    variant="neutralWeak"
                    size="medium"
                    disabled={props.pending}
                    onClick={props.onClose}
                  >
                    그만두기
                  </ActionButton>
                  <ActionButton
                    type="submit"
                    variant="neutralSolid"
                    size="medium"
                    loading={props.pending}
                  >
                    {props.confirm}
                  </ActionButton>
                </ResponsivePair>
              </Dialog.Footer>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
