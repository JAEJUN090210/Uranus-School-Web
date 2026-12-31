import { ActionButton, Dialog, Portal, ResponsivePair } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { SelectField } from "@uranus/shared/components/SelectField";
import { useToast } from "@uranus/shared/components/Toast";
import { messageOf } from "@uranus/shared/errors";
import { type FormEvent, useState } from "react";
import { placeOf } from "@/shared/labels";
import { textOf } from "@/shared/week";
import styles from "./Changes.module.css";
import { useDirectory } from "./data";
import type { ChangeRequest } from "./requests";
import screen from "./Screen.module.css";
import type { Mine } from "./SwapRequest";

const NONE = { value: "", label: "골라 주세요" };

/** 내 수업을 눌렀을 때 교체할지, 대강을 부탁할지 고른다. 대강은 여기에서 바로 신청한다. */
export function LessonActions(props: {
  mine: Mine;
  /** 교체할 수 없는 수업이면 대강만 고를 수 있다. */
  swappable: boolean;
  onSwap: () => void;
  onClose: () => void;
}) {
  const { mine, onClose } = props;
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState({ substituteId: "", reason: "" });
  const [submitted, setSubmitted] = useState(false);
  const toast = useToast();
  const queries = useQueryClient();
  const directory = useDirectory().data;
  const { day, lesson } = mine;
  const what = `${placeOf({ ...lesson, date: day.date })} ${lesson.classes.join(", ")} ${textOf(lesson, "teacher").title}`;

  const sending = useMutation({
    mutationFn: () =>
      request<ChangeRequest>("POST", "/teacher/requests/substitution", {
        blockId: lesson.id,
        date: lesson.movedFrom?.date ?? day.date,
        ...draft,
      }),
    onSuccess: async (saved) => {
      onClose();
      await queries.invalidateQueries();
      toast(`${saved.substitute?.name} 선생님에게 대강을 부탁했어요`);
    },
  });
  const change = (part: Partial<typeof draft>) => {
    sending.reset();
    setDraft((current) => ({ ...current, ...part }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (draft.substituteId && draft.reason.trim() && !sending.isPending) sending.mutate();
  };
  const teachers = (directory?.teachers ?? [])
    .filter(({ id }) => id !== directory?.teacherId)
    .map(({ id, name }) => ({ value: id, label: name }));

  return (
    <Dialog.Root open onOpenChange={(open) => !open && !sending.isPending && onClose()}>
      <Portal>
        <Dialog.Positioner>
          <Dialog.Backdrop />
          <Dialog.Content asChild>
            <form className={screen.dialog} onSubmit={submit} noValidate>
              <Dialog.Header>
                <Dialog.Title>{asking ? "대강 신청" : "수업을 어떻게 바꿀까요?"}</Dialog.Title>
                <Dialog.Description>{what}</Dialog.Description>
              </Dialog.Header>
              {asking ? (
                <>
                  <Dialog.Body>
                    <div className={styles.fields}>
                      <SelectField
                        label="대신할 교사"
                        value={draft.substituteId}
                        options={draft.substituteId ? teachers : [NONE, ...teachers]}
                        onValueChange={(substituteId) => change({ substituteId })}
                      />
                      <FormField
                        label="사유"
                        maxLength={200}
                        value={draft.reason}
                        onValueChange={(reason) => change({ reason })}
                        description="대신할 선생님과 관리자에게만 보여요."
                        error={submitted && !draft.reason.trim() ? "사유를 써 주세요." : undefined}
                      />
                      {submitted && !draft.substituteId && (
                        <Notice tone="critical">대신할 교사를 골라 주세요.</Notice>
                      )}
                      {sending.error ? (
                        <Notice tone="critical">{messageOf(sending.error)}</Notice>
                      ) : null}
                    </div>
                  </Dialog.Body>
                  <Dialog.Footer>
                    <ResponsivePair gap="x2">
                      <ActionButton
                        type="button"
                        variant="neutralWeak"
                        size="medium"
                        disabled={sending.isPending}
                        onClick={onClose}
                      >
                        그만두기
                      </ActionButton>
                      <ActionButton
                        type="submit"
                        variant="brandSolid"
                        size="medium"
                        loading={sending.isPending}
                      >
                        신청하기
                      </ActionButton>
                    </ResponsivePair>
                  </Dialog.Footer>
                </>
              ) : (
                <Dialog.Body>
                  <div className={styles.choices}>
                    <ActionButton
                      type="button"
                      variant="neutralWeak"
                      size="large"
                      disabled={!props.swappable}
                      onClick={props.onSwap}
                    >
                      다른 선생님과 교체
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="neutralWeak"
                      size="large"
                      onClick={() => setAsking(true)}
                    >
                      다른 선생님에게 대강 부탁
                    </ActionButton>
                  </div>
                  {!props.swappable && (
                    <p className="t4Regular muted">교체할 수 없는 수업이에요.</p>
                  )}
                </Dialog.Body>
              )}
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
