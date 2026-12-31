import { ActionButton } from "@seed-design/react";
import { Notice as Alert } from "@uranus/shared/components/Notice";
import { isNetworkError } from "@uranus/shared/errors";
import { useEffect } from "react";
import { Disconnected } from "@/components/Disconnected";
import { NoticeArticle, NoticeList } from "@/components/Notices";
import { useNarrow } from "@/shared/useNarrow";
import { useNow } from "@/shared/useNow";
import { isCodeRejected, messageOf } from "./api";
import { useNotices, useReadMarks } from "./data";
import styles from "./NoticesScreen.module.css";
import { className, type Profile } from "./profile";
import screen from "./TimetableScreen.module.css";

/** 우리 반이 볼 공지. 창이 좁으면 목록과 내용을 번갈아 보여준다. */
export function NoticesScreen(props: {
  profile: Profile;
  /** 열어 둔 공지. */
  picked: string | undefined;
  onPick: (id: string | undefined) => void;
  onBack: () => void;
}) {
  const { profile, picked, onPick, onBack } = props;
  const now = useNow();
  const narrow = useNarrow();
  const notices = useNotices(profile);
  const { isRead, markRead } = useReadMarks(notices.data);
  const selected = notices.data?.find((notice) => notice.id === picked);
  useEffect(() => {
    if (selected) markRead(selected);
  });
  const disconnected = isNetworkError(notices.error);
  const reading = narrow && selected !== undefined;

  return (
    <div className={screen.layout}>
      <header className={screen.header}>
        <div>
          <p className="t4Regular muted">
            {profile.school} {className(profile)}
          </p>
          <h1 className="screenTitle">공지</h1>
        </div>
        <ActionButton
          variant="neutralWeak"
          size="medium"
          onClick={reading ? () => onPick(undefined) : onBack}
        >
          {reading ? "목록으로" : "시간표로"}
        </ActionButton>
      </header>
      <main className={`${screen.content} ${styles.content}`}>
        {disconnected && (
          <Disconnected
            what="공지"
            at={notices.data ? notices.dataUpdatedAt : undefined}
            now={now}
            retry={() => notices.refetch()}
          />
        )}
        {notices.error && !disconnected ? (
          <Alert tone="warning">
            {isCodeRejected(notices.error)
              ? "학교 코드가 바뀌었어요. 시간표 화면에서 새 코드를 입력해 주세요."
              : messageOf(notices.error)}
          </Alert>
        ) : null}
        <div className={styles.layout} data-narrow={narrow ? "" : undefined}>
          {!reading && (
            <section className={styles.card} aria-label="공지 목록">
              {notices.data?.length === 0 && (
                <p className={`t5Regular ${screen.empty}`}>아직 공지가 없어요.</p>
              )}
              {notices.data && (
                <NoticeList
                  notices={notices.data}
                  picked={picked}
                  isRead={isRead}
                  now={now}
                  onPick={(notice) => onPick(notice.id)}
                />
              )}
            </section>
          )}
          {(!narrow || reading) && (
            <section className={styles.card} aria-label="공지 내용">
              {selected ? (
                <NoticeArticle notice={selected} now={now} />
              ) : (
                <p className={`t5Regular ${screen.empty}`}>
                  왼쪽에서 공지를 고르면 내용을 볼 수 있어요.
                </p>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
