import { ALL_PERMISSIONS, PERMISSIONS } from "@uranus/shared/apiKeys";
import { ENDPOINTS, exampleOf } from "@/docs/endpoints";
import { Code } from "@/portal/Code";
import { LinkButton } from "@/portal/ui";
import { publicApiUrl } from "@/server/config";
import styles from "./page.module.css";

const FREE = ["학교와 학급 목록", "학급 시간표", "공지", "소식"];

export default function Home() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.pitch}>
          <h1 className="t10Bold">
            우리 학교 시간표로
            <br />
            필요한 것을 만들어 보세요
          </h1>
          <p className="articleBody">
            학교 코드와 API 키로 시간표와 공지를 조회할 수 있어요.
            <br />
            교실 화면, 알림 봇, 위젯에 바로 연결해 보세요.
          </p>
          <div className={styles.actions}>
            <LinkButton href="/keys" variant="brandSolid">
              키 만들기
            </LinkButton>
            <LinkButton href="/docs" variant="neutralWeak">
              문서 보기
            </LinkButton>
          </div>
        </div>
        <Code label="학급 시간표 요청 예제">
          {exampleOf("curl", `${publicApiUrl()}/timetable?grade=1&number=1`)}
        </Code>
      </section>
      <section className={styles.section} aria-labelledby="views">
        <h2 id="views" className="t7Bold">
          {ENDPOINTS.length}가지를 조회할 수 있어요
        </h2>
        <div className={styles.views}>
          <div>
            <h3 className="t5Bold">키를 만들면 바로</h3>
            <ul className="t5Regular">
              {FREE.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="t5Bold">학교 관리자가 승인하면</h3>
            <dl className="t5Regular">
              {ALL_PERMISSIONS.map((permission) => (
                <div key={permission}>
                  <dt>{PERMISSIONS[permission][0]}</dt>
                  <dd className="t4Regular muted">{PERMISSIONS[permission][1]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="start">
        <h2 id="start" className="t7Bold">
          시작하기
        </h2>
        <ol className={styles.steps}>
          <li>
            <h3 className="t5Bold">GitHub으로 로그인해요</h3>
            <p className="t4Regular muted">공개된 아이디와 이름만 받아요.</p>
          </li>
          <li>
            <h3 className="t5Bold">학교 코드로 키를 만들어요</h3>
            <p className="t4Regular muted">키 하나로 학교 한 곳을 조회해요.</p>
          </li>
          <li>
            <h3 className="t5Bold">요청에 키와 학교 코드를 넣어요</h3>
            <p className="t4Regular muted">1분에 60번, 하루에 10,000번까지 부를 수 있어요.</p>
          </li>
        </ol>
      </section>
    </main>
  );
}
