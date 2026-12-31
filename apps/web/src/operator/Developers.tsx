import { IconMagnifyingglassLine } from "@karrotmarket/react-monochrome-icon";
import { ActionButton, Badge, PrefixIcon, SearchInput } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ApiKey, dayOf, permissionName } from "@uranus/shared/apiKeys";
import { Notice } from "@uranus/shared/components/Notice";
import { useToast } from "@uranus/shared/components/Toast";
import { messageOf } from "@uranus/shared/errors";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ApiKeyStatus } from "@/components/ApiKeyStatus";
import { GithubLink } from "@/components/GithubLink";
import { ReasonDialog } from "@/components/ReasonDialog";
import {
  blockDeveloper,
  type DeveloperWithKeys,
  resumeKey,
  stopKey,
  unblockDeveloper,
  useDevelopers,
} from "./data";
import styles from "./Operator.module.css";

const compact = (text: string) => text.replace(/\s+/g, "").toLowerCase();
const count = (calls: number) => `${calls.toLocaleString("ko-KR")}번`;

/** 외부 개발자의 목록과 고른 개발자. 고른 개발자를 주소에 적어 뒤로 가기로 돌아올 수 있다. */
export function Developers() {
  const router = useRouter();
  const picked = useSearchParams().get("developer") ?? undefined;
  const open = (id?: string) =>
    router.push(`/operator?menu=developers${id ? `&developer=${id}` : ""}`, { scroll: false });
  const developers = useDevelopers();
  const [search, setSearch] = useState("");
  const all = developers.data;
  // 학교 이름으로도 찾아, 어느 학교를 조회하는 개발자인지 알 수 있게 한다.
  const shown = all?.filter(({ developer, keys }) =>
    compact(
      [developer.name, developer.githubLogin, ...keys.map((key) => key.school.name)].join(" "),
    ).includes(compact(search)),
  );
  const selected = all?.find(({ developer }) => developer.id === picked);
  return (
    <main className={styles.content} data-picked={picked ? "" : undefined}>
      <section className={`${styles.card} ${styles.list}`} aria-label="개발자 목록">
        <h1 className="screenTitle">개발자</h1>
        {developers.error ? <Notice tone="critical">{messageOf(developers.error)}</Notice> : null}
        {all && all.length > 0 && (
          <SearchInput.Root value={search} onValueChange={setSearch} className={styles.search}>
            <PrefixIcon svg={<IconMagnifyingglassLine />} />
            <SearchInput.Input aria-label="개발자 찾기" placeholder="이름, 아이디, 학교로 찾기" />
          </SearchInput.Root>
        )}
        {all?.length === 0 && (
          <p className={`t5Regular ${styles.empty}`}>아직 가입한 개발자가 없어요.</p>
        )}
        {all && all.length > 0 && shown?.length === 0 && (
          <p className={`t5Regular ${styles.empty}`}>찾는 개발자가 없어요.</p>
        )}
        <ul className={styles.items}>
          {shown?.map(({ developer, keys }) => (
            <li key={developer.id}>
              <button
                type="button"
                className={styles.item}
                aria-current={developer.id === picked ? "true" : undefined}
                onClick={() => open(developer.id)}
              >
                <span className="t5Bold">{developer.name}</span>
                <span className="t3Regular muted">
                  {developer.block ? "제한됨 · " : ""}키 {keys.length}개 · 오늘{" "}
                  {count(keys.reduce((sum, key) => sum + key.calls.today, 0))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className={`${styles.card} ${styles.detail}`} aria-label="개발자 관리">
        <div className={styles.back}>
          <ActionButton variant="ghost" size="small" onClick={() => open()}>
            개발자 목록으로
          </ActionButton>
        </div>
        {selected && <DeveloperDetail key={selected.developer.id} {...selected} />}
        {picked && all && !selected && (
          <p className={`t5Regular ${styles.empty}`}>없는 개발자예요. 목록에서 다시 골라 주세요.</p>
        )}
        {!picked && (
          <p className={`t5Regular ${styles.empty}`}>
            개발자를 고르면 키와 호출 수를 보고 제한할 수 있어요.
          </p>
        )}
      </section>
    </main>
  );
}

function DeveloperDetail({ developer, keys }: DeveloperWithKeys) {
  return (
    <>
      <div className={styles.group}>
        <div className={styles.title}>
          <h2 className="t7Bold">{developer.name}</h2>
          <Badge.Root variant="weak" size="large" tone={developer.block ? "critical" : "positive"}>
            <Badge.Label>{developer.block ? "제한됨" : "사용 중"}</Badge.Label>
          </Badge.Root>
        </div>
        <p className="t4Regular muted">
          <GithubLink login={developer.githubLogin} /> · {dayOf(developer.createdAt)}에 가입
        </p>
        {developer.block && (
          <Notice tone="critical">
            {`${dayOf(developer.block.at)}에 제한해서 모든 키가 막혔어요.\n이유: ${developer.block.reason}`}
          </Notice>
        )}
        <StopButton
          stopped={!!developer.block}
          stopLabel="개발자 제한"
          resumeLabel="제한 풀기"
          title={`${developer.name} 님을 제한할까요?`}
          text="모든 키가 바로 막히고, 개발자가 이유를 볼 수 있어요."
          confirm="제한하기"
          done={["개발자를 제한했어요", "제한을 풀었어요"]}
          onStop={(reason) => blockDeveloper(developer.id, reason)}
          onResume={() => unblockDeveloper(developer.id)}
        />
      </div>
      <div className={styles.group}>
        <h3 className="t6Bold">API 키</h3>
        {keys.length === 0 && <p className="t4Regular muted">아직 만든 키가 없어요.</p>}
        <ul className={styles.admins}>
          {keys.map((key) => (
            <KeyRow key={key.id} apiKey={key} blocked={!!developer.block} />
          ))}
        </ul>
      </div>
    </>
  );
}

function KeyRow({ apiKey, blocked }: { apiKey: ApiKey; blocked: boolean }) {
  const { operatorStop, permissions, request, calls } = apiKey;
  return (
    <li>
      <div className={styles.admin}>
        <span>
          <strong className="t5Bold">{apiKey.name}</strong>
          <span className="t4Regular muted">{apiKey.school.name}</span>
        </span>
        <ApiKeyStatus apiKey={apiKey} blocked={blocked} />
      </div>
      <dl className={`t4Regular ${styles.details}`}>
        <dt>호출 수</dt>
        <dd>
          오늘 {count(calls.today)}, 최근 30일 {count(calls.recent)}
        </dd>
        <dt>승인한 조회</dt>
        <dd>{permissions.map(permissionName).join(", ") || "없음"}</dd>
        {request && (
          <>
            <dt>용도</dt>
            <dd>{request.purpose}</dd>
          </>
        )}
        {operatorStop && (
          <>
            <dt>중지한 이유</dt>
            <dd>{operatorStop.reason}</dd>
          </>
        )}
      </dl>
      <StopButton
        stopped={!!operatorStop}
        stopLabel="키 중지"
        resumeLabel="다시 사용"
        name={apiKey.name}
        title="이 키를 중지할까요?"
        text="키가 바로 막히고, 개발자가 이유를 볼 수 있어요."
        confirm="중지하기"
        done={["키를 중지했어요", "다시 쓸 수 있게 했어요"]}
        onStop={(reason) => stopKey(apiKey.id, reason)}
        onResume={() => resumeKey(apiKey.id)}
      />
    </li>
  );
}

/** 이유를 적어 막고, 다시 풀 때는 바로 푼다. */
function StopButton(props: {
  stopped: boolean;
  stopLabel: string;
  resumeLabel: string;
  /** 같은 버튼이 여러 개일 때 화면 읽기 프로그램이 구분할 이름. */
  name?: string;
  title: string;
  text: string;
  confirm: string;
  done: [stopped: string, resumed: string];
  onStop: (reason: string) => Promise<unknown>;
  onResume: () => Promise<unknown>;
}) {
  const { stopped } = props;
  const [asking, setAsking] = useState(false);
  const toast = useToast();
  const queries = useQueryClient();
  const changing = useMutation({
    mutationFn: async (reason: string) => {
      await (stopped ? props.onResume() : props.onStop(reason));
    },
    onSuccess: async () => {
      setAsking(false);
      toast(props.done[stopped ? 1 : 0]);
      await queries.invalidateQueries();
    },
  });
  const label = stopped ? props.resumeLabel : props.stopLabel;
  return (
    <>
      <div className={styles.buttons}>
        <ActionButton
          variant="neutralWeak"
          size="small"
          aria-label={props.name ? `${props.name} ${label}` : undefined}
          loading={changing.isPending && !asking}
          onClick={() => {
            changing.reset();
            if (stopped) changing.mutate("");
            else setAsking(true);
          }}
        >
          {label}
        </ActionButton>
      </div>
      {changing.error && !asking ? (
        <Notice tone="critical">{messageOf(changing.error)}</Notice>
      ) : null}
      {asking && (
        <ReasonDialog
          title={props.title}
          text={props.text}
          confirm={props.confirm}
          required
          error={changing.error ? messageOf(changing.error) : undefined}
          pending={changing.isPending}
          onConfirm={(reason) => changing.mutate(reason)}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
