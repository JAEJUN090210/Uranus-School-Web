import { ActionButton } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@uranus/shared/api";
import { ConfirmDialog } from "@uranus/shared/components/ConfirmDialog";
import { Notice as Alert } from "@uranus/shared/components/Notice";
import { useToast } from "@uranus/shared/components/Toast";
import { isNetworkError, messageOf } from "@uranus/shared/errors";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Disconnected } from "@/components/Disconnected";
import { NoticeArticle, NoticeList } from "@/components/Notices";
import { navigate } from "@/shared/navigate";
import type { Notice } from "@/shared/notices";
import { useNarrow } from "@/shared/useNarrow";
import { useNow } from "@/shared/useNow";
import { useIsAdmin } from "./me";
import { NoticeForm } from "./NoticeForm";
import styles from "./Notices.module.css";
import { useMyReadNotices, useNotices } from "./readNotices";
import screen from "./Screen.module.css";
import { useGuard } from "./UnsavedGuard";

/** 이번 학기의 공지를 보고 쓴다. */
export function NoticeScreen() {
  const narrow = useNarrow();
  const now = useNow();
  const notices = useNotices();
  const { isRead, markRead } = useMyReadNotices(notices.data);
  const params = useSearchParams();
  const id = params.get("notice") ?? undefined;
  const { leave } = useGuard();

  const selected = notices.data?.find((notice) => notice.id === id);
  const editing = selected?.mine && params.has("edit");
  const writing = params.has("write") || editing;
  /** 좁은 화면에서는 목록과 내용을 번갈아 보여준다. */
  const reading = narrow && (writing || selected !== undefined);
  useEffect(() => {
    if (selected) markRead(selected);
  });
  const disconnected = isNetworkError(notices.error);
  const read = (notice?: string, replace = false) =>
    navigate("/teacher", { menu: "notice", notice }, { replace });
  /** 쓰던 화면을 끝냈으므로 뒤로 가기로 다시 열리지 않게 한다. */
  const finish = (notice?: string) => read(notice, true);

  return (
    <>
      <header className={screen.header}>
        <div className={screen.title}>
          <h1 className="screenTitle">공지</h1>
          {reading ? (
            <ActionButton variant="neutralWeak" size="medium" onClick={() => leave(() => read())}>
              목록으로
            </ActionButton>
          ) : (
            <ActionButton
              variant="neutralWeak"
              size="medium"
              disabled={disconnected || (writing && !editing)}
              onClick={() => leave(() => navigate("/teacher", { menu: "notice", write: "1" }))}
            >
              공지 쓰기
            </ActionButton>
          )}
        </div>
      </header>
      <div className={screen.content}>
        {disconnected && (
          <Disconnected
            what="공지"
            at={notices.data ? notices.dataUpdatedAt : undefined}
            now={now}
            retry={() => notices.refetch()}
          />
        )}
        {notices.error && !disconnected ? (
          <Alert tone="critical">{messageOf(notices.error)}</Alert>
        ) : null}
        <div className={styles.layout}>
          {!reading && (
            <section className={screen.card} aria-label="공지 목록">
              {notices.data?.length === 0 && (
                <p className={`t5Regular ${screen.empty}`}>이번 학기에 쓴 공지가 없어요.</p>
              )}
              {notices.data && (
                <NoticeList
                  notices={notices.data}
                  picked={selected?.id}
                  isRead={isRead}
                  now={now}
                  onPick={(notice) => leave(() => read(notice.id))}
                />
              )}
            </section>
          )}
          {(!narrow || reading) && (
            <section className={screen.card} aria-label={writing ? "공지 쓰기" : "공지 내용"}>
              {writing && !editing && (
                <NoticeForm
                  key="write"
                  notice={undefined}
                  onSaved={finish}
                  onCancel={() => finish()}
                />
              )}
              {editing && selected && (
                <NoticeForm
                  key={selected.id}
                  notice={selected}
                  onSaved={finish}
                  onCancel={() => finish(selected.id)}
                />
              )}
              {!writing &&
                (selected ? (
                  <>
                    <NoticeArticle notice={selected} now={now} />
                    {!disconnected && (
                      <Actions
                        key={selected.id}
                        notice={selected}
                        onEdit={() =>
                          navigate("/teacher", { menu: "notice", notice: selected.id, edit: "1" })
                        }
                      />
                    )}
                  </>
                ) : (
                  <p className={`t5Regular ${screen.empty}`}>
                    왼쪽에서 공지를 고르면 내용을 볼 수 있어요.
                  </p>
                ))}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

/** 쓴 사람은 고치고 지울 수 있고, 관리자는 고정하고 지울 수 있다. */
function Actions({ notice, onEdit }: { notice: Notice; onEdit: () => void }) {
  const admin = useIsAdmin();
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();
  const queries = useQueryClient();
  const pin = useMutation({
    mutationFn: () =>
      request<Notice>("PUT", `/teacher/admin/notices/${notice.id}/pin`, { pinned: !notice.pinned }),
    onSuccess: async (saved) => {
      await queries.invalidateQueries();
      toast(saved.pinned ? "공지를 위에 고정했어요" : "고정을 풀었어요");
    },
    onError: (error) => toast(messageOf(error), "critical"),
  });
  const remove = useMutation({
    mutationFn: () => request<null>("DELETE", `/teacher/notices/${notice.id}`),
    onSuccess: async () => {
      await queries.invalidateQueries();
      toast("공지를 삭제했어요");
    },
  });
  if (!admin && !notice.mine) return null;
  return (
    <div className={styles.buttons}>
      {admin && (
        <ActionButton
          variant="neutralWeak"
          size="medium"
          loading={pin.isPending}
          onClick={() => pin.mutate()}
        >
          {notice.pinned ? "고정 풀기" : "위에 고정하기"}
        </ActionButton>
      )}
      {notice.mine && (
        <ActionButton variant="neutralWeak" size="medium" onClick={onEdit}>
          고치기
        </ActionButton>
      )}
      <ActionButton variant="neutralWeak" size="medium" onClick={() => setDeleting(true)}>
        삭제
      </ActionButton>
      {deleting && (
        <ConfirmDialog
          title="공지를 삭제할까요?"
          confirm="삭제하기"
          cancel="취소"
          pending={remove.isPending}
          onConfirm={() => remove.mutate()}
          onCancel={() => {
            remove.reset();
            setDeleting(false);
          }}
        >
          {remove.error ? messageOf(remove.error) : "삭제하면 되돌릴 수 없어요."}
        </ConfirmDialog>
      )}
    </div>
  );
}
