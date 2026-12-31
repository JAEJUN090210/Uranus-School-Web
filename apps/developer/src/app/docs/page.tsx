import type { Metadata } from "next";
import styles from "@/docs/Docs.module.css";
import { EndpointDoc } from "@/docs/EndpointDoc";
import { ERRORS, GROUPS } from "@/docs/endpoints";
import { Code } from "@/portal/Code";
import { ApprovalBadge } from "@/portal/ui";
import { publicApiUrl } from "@/server/config";

export const metadata: Metadata = { title: "문서" };

const GUIDES = [
  ["auth", "인증"],
  ["limits", "호출 제한"],
  ["cache", "바뀐 것만 받기"],
  ["errors", "오류"],
] as const;

export default function Docs() {
  const base = publicApiUrl();
  return (
    <div className={styles.layout}>
      <nav className={styles.contents} aria-label="문서 차례">
        <strong className="t3Bold muted">시작하기</strong>
        {GUIDES.map(([id, title]) => (
          <a key={id} href={`#${id}`} className="t4Regular">
            {title}
          </a>
        ))}
        {GROUPS.map((group) => (
          <div key={group.title}>
            <strong className="t3Bold muted">{group.title}</strong>
            {group.endpoints.map((endpoint) => (
              <a key={endpoint.id} href={`#${endpoint.id}`} className="t4Regular">
                {endpoint.title}
              </a>
            ))}
          </div>
        ))}
      </nav>
      <main className={styles.main}>
        <header className={styles.guide}>
          <h1 className="t9Bold">API 문서</h1>
          <p className="articleBody">
            모든 주소는 <code>{base}</code>로 시작하고 JSON으로 답해요.
            <br />
            조회만 할 수 있고 자료를 바꾸지는 못해요.
          </p>
        </header>
        <section id="auth" className={styles.guide}>
          <h2 className="t7Bold">인증</h2>
          <p className="articleBody">요청마다 두 헤더를 함께 보내요.</p>
          <Code label="인증 헤더">
            {"Authorization: Bearer 내_API_키\nX-School-Code: 학교_코드"}
          </Code>
          <p className="articleBody">
            키는 브라우저나 앱에 넣지 말고 서버에만 두세요.
            <br />
            학교가 학교 코드를 재발급하면 새 코드를 넣을 때까지 조회할 수 없어요.
          </p>
        </section>
        <section id="limits" className={styles.guide}>
          <h2 className="t7Bold">호출 제한</h2>
          <p className="articleBody">
            키마다 1분에 60번, 하루에 10,000번까지 부를 수 있어요.
            <br />
            넘으면 429로 답하고, <code>Retry-After</code>에 기다릴 시간(초)을 적어요.
          </p>
        </section>
        <section id="cache" className={styles.guide}>
          <h2 className="t7Bold">바뀐 것만 받기</h2>
          <p className="articleBody">
            응답의 <code>ETag</code>를 다음 요청의 <code>If-None-Match</code>에 넣어 보세요.
            <br />
            바뀌지 않았으면 내용 없이 304로 답해요.
            <br />이 요청도 호출 수에 들어가요.
          </p>
        </section>
        <section id="errors" className={styles.guide}>
          <h2 className="t7Bold">오류</h2>
          <p className="articleBody">
            응답의 <code>code</code>로 구분해 주세요.
            <br />
            <code>detail</code>의 문장은 바뀔 수 있어요.
          </p>
          <div className={styles.scroll}>
            <table className="t4Regular">
              <thead>
                <tr>
                  <th scope="col">상태</th>
                  <th scope="col">code</th>
                  <th scope="col">뜻</th>
                </tr>
              </thead>
              <tbody>
                {ERRORS.map(([status, code, description]) => (
                  <tr key={code}>
                    <td>{status}</td>
                    <td>
                      <code>{code}</code>
                    </td>
                    <td>{description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {GROUPS.map((group) => (
          <section key={group.title} className={styles.group}>
            <div className={styles.groupTitle}>
              <h2 className="t8Bold">{group.title}</h2>
              {group.permission && <ApprovalBadge />}
            </div>
            {group.endpoints.map((endpoint) => (
              <EndpointDoc key={endpoint.id} endpoint={endpoint} base={base} />
            ))}
          </section>
        ))}
      </main>
    </div>
  );
}
