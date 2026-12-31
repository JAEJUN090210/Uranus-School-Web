import { ActionButton } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  type ApiKey,
  dayOf,
  PERMISSIONS,
  type Permission,
  permissionName,
} from "@uranus/shared/apiKeys";
import { Notice } from "@uranus/shared/components/Notice";
import { useToast } from "@uranus/shared/components/Toast";
import { messageOf as sharedMessageOf } from "@uranus/shared/errors";
import { useState } from "react";
import { ApiKeyStatus } from "@/components/ApiKeyStatus";
import { GithubLink } from "@/components/GithubLink";
import { ReasonDialog } from "@/components/ReasonDialog";
import styles from "./ApiKeyDetail.module.css";
import changes from "./Changes.module.css";
import { approve, isPending, reject, resume, stop } from "./keyRequests";
import screen from "./Screen.module.css";

type Action = "approve" | "reject" | "stop" | "resume";

const DONE: Record<Action, string> = {
  approve: "승인했어요",
  reject: "신청을 거절했어요",
  stop: "키를 중지했어요",
  resume: "다시 쓸 수 있게 했어요",
};

const ASKING = {
  reject: {
    title: "신청을 거절할까요?",
    text: "개발자가 이유를 볼 수 있어요.",
    confirm: "거절하기",
  },
  stop: {
    title: "이 키를 중지할까요?",
    text: "이 키를 쓰는 프로그램이 바로 멈춰요.",
    confirm: "중지하기",
  },
};

const messageOf = (error: unknown) =>
  sharedMessageOf(error, {
    API_REQUEST_CLOSED: "이미 처리했거나 개발자가 취소한 신청이에요.",
    NOT_FOUND: "그사이 개발자가 삭제한 키예요.",
  });

/** 그사이 신청이나 키가 없어졌는지. 목록에서 빠지면 이 화면도 닫히므로 따로 알린다. */
const isGone = (error: unknown) =>
  ["API_REQUEST_CLOSED", "NOT_FOUND"].includes((error as { code?: string } | null)?.code ?? "");

/** 키 하나의 신청과 지금 할 수 있는 일. */
export function ApiKeyDetail({ apiKey }: { apiKey: ApiKey }) {
  const { request, developer, permissions, schoolStop, operatorStop } = apiKey;
  const toast = useToast();
  const queries = useQueryClient();
  const [asking, setAsking] = useState<"reject" | "stop">();
  const acting = useMutation({
    mutationFn: ({ action, reason = "" }: { action: Action; reason?: string }) => {
      switch (action) {
        case "approve":
          return approve(request?.id ?? "");
        case "reject":
          return reject(request?.id ?? "", reason);
        case "stop":
          return stop(apiKey.id, reason);
        case "resume":
          return resume(apiKey.id);
      }
    },
    onSuccess: async (_, { action }) => {
      setAsking(undefined);
      toast(DONE[action]);
      await queries.invalidateQueries();
    },
    onError: (error) => {
      if (isGone(error)) {
        setAsking(undefined);
        toast(messageOf(error), "critical");
      }
      return queries.invalidateQueries();
    },
  });
  const error = acting.error && !isGone(acting.error) ? messageOf(acting.error) : undefined;
  const ask = (action: "reject" | "stop") => {
    acting.reset();
    setAsking(action);
  };
  const pending = isPending(apiKey);
  // 승인할 신청이 있으면 그 버튼이 먼저 보이게 작게 둔다.
  const size = pending ? "small" : "large";
  return (
    <>
      <div className={changes.heading}>
        <h2 className="t6Bold">{apiKey.name}</h2>
        <ApiKeyStatus apiKey={apiKey} />
      </div>
      {operatorStop && (
        <Notice tone="critical">{`운영자가 중지했어요.\n이유: ${operatorStop.reason}`}</Notice>
      )}
      {schoolStop && (
        <Notice tone="critical">
          {`${dayOf(schoolStop.at)}에 중지했어요.${
            schoolStop.reason ? `\n이유: ${schoolStop.reason}` : ""
          }`}
        </Notice>
      )}
      <dl className={`t4Regular ${changes.details}`}>
        <dt>개발자</dt>
        <dd>
          {developer.name}
          <br />
          <GithubLink login={developer.githubLogin} />
        </dd>
        {request && (
          <>
            <dt>용도</dt>
            <dd className={styles.purpose}>{request.purpose}</dd>
            <dt>신청한 날</dt>
            <dd>{dayOf(request.createdAt)}</dd>
          </>
        )}
        {request?.status === "REJECTED" && (
          <>
            <dt>거절</dt>
            <dd>
              {request.permissions.map(permissionName).join(", ")}
              {request.reason && (
                <>
                  <br />
                  이유: {request.reason}
                </>
              )}
            </dd>
          </>
        )}
        <dt>호출 수</dt>
        <dd>
          오늘 {apiKey.calls.today.toLocaleString("ko-KR")}번
          <br />
          최근 30일 {apiKey.calls.recent.toLocaleString("ko-KR")}번
        </dd>
      </dl>
      {pending && request && <Views title="신청한 조회" items={request.permissions} />}
      {permissions.length > 0 && <Views title="승인한 조회" items={permissions} />}
      {error && !asking ? <Notice tone="critical">{error}</Notice> : null}
      <div className={pending ? undefined : screen.actions}>
        {schoolStop ? (
          <ActionButton
            variant="neutralWeak"
            size={size}
            disabled={acting.isPending}
            onClick={() => acting.mutate({ action: "resume" })}
          >
            다시 사용
          </ActionButton>
        ) : (
          <ActionButton
            variant="neutralWeak"
            size={size}
            disabled={acting.isPending}
            onClick={() => ask("stop")}
          >
            키 중지
          </ActionButton>
        )}
      </div>
      {pending && (
        <div className={screen.actions}>
          <ActionButton
            variant="neutralWeak"
            size="large"
            disabled={acting.isPending}
            onClick={() => ask("reject")}
          >
            거절하기
          </ActionButton>
          <ActionButton
            variant="brandSolid"
            size="large"
            loading={acting.isPending}
            onClick={() => acting.mutate({ action: "approve" })}
          >
            승인하기
          </ActionButton>
        </div>
      )}
      {asking && (
        <ReasonDialog
          {...ASKING[asking]}
          error={error}
          pending={acting.isPending}
          onConfirm={(reason) => acting.mutate({ action: asking, reason })}
          onClose={() => {
            acting.reset();
            setAsking(undefined);
          }}
        />
      )}
    </>
  );
}

function Views({ title, items }: { title: string; items: Permission[] }) {
  return (
    <div className={styles.views}>
      <h3 className="t4Bold">{title}</h3>
      <ul>
        {items.map((permission) => (
          <li key={permission}>
            <span className="t4Medium">{permissionName(permission)}</span>
            <span className="t3Regular muted">{PERMISSIONS[permission][1]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
