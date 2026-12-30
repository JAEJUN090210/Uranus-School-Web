"use client";

import { Badge } from "@seed-design/react";
import { type Notice, splitLinks, targetLabel } from "@/shared/notices";
import { receivedAt } from "@/shared/week";
import styles from "./Notices.module.css";

const timeOf = (time: string, now: Date) => receivedAt(new Date(time).getTime(), now);

/** 공지 제목들. 읽지 않은 공지는 굵게 적고 '새 글'을 붙인다. */
export function NoticeList(props: {
  notices: Notice[];
  picked: string | undefined;
  isRead: (notice: Notice) => boolean;
  now: Date;
  onPick: (notice: Notice) => void;
}) {
  return (
    <ul className={styles.list}>
      {props.notices.map((notice) => {
        const read = props.isRead(notice);
        return (
          <li key={notice.id}>
            <button
              type="button"
              className={styles.item}
              aria-current={notice.id === props.picked ? "true" : undefined}
              onClick={() => props.onPick(notice)}
            >
              <span className={styles.title}>
                {notice.pinned && <Mark label="고정" tone="neutral" />}
                {!read && <Mark label="새 글" tone="brand" />}
                <span className={read ? "t5Regular" : "t5Bold"}>{notice.title}</span>
              </span>
              <span className="t3Regular muted">
                {[targetLabel(notice), notice.author, timeOf(notice.createdAt, props.now)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Mark({ label, tone }: { label: string; tone: "neutral" | "brand" }) {
  return (
    <Badge.Root variant="weak" size="medium" tone={tone}>
      <Badge.Label>{label}</Badge.Label>
    </Badge.Root>
  );
}

/** 공지 하나. 글에 있는 주소는 새 탭에서 연다. */
export function NoticeArticle({ notice, now }: { notice: Notice; now: Date }) {
  return (
    <article className={styles.article} aria-label={notice.title}>
      <header>
        <h2 className="t7Bold">{notice.title}</h2>
        <p className="t4Regular muted">
          {[targetLabel(notice), notice.author, timeOf(notice.createdAt, now)]
            .filter(Boolean)
            .join(" · ")}
          {notice.editedAt && ` · ${timeOf(notice.editedAt, now)}에 수정됨`}
        </p>
      </header>
      <p className={`articleBody ${styles.body}`}>
        {splitLinks(notice.body).map((part, index) =>
          index % 2 === 0 ? (
            part
          ) : (
            <a
              // biome-ignore lint/suspicious/noArrayIndexKey: 한 글 안에서 순서가 바뀌지 않는다.
              key={index}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
            >
              {part}
            </a>
          ),
        )}
      </p>
    </article>
  );
}
