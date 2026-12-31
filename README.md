# Uranus School Web

학교 시간표 서비스 Uranus School의 웹입니다. 학생은 학교 코드만으로 우리 반 시간표와 공지를 보고, 교사는 로그인해서 시간표와 공지를 보고 교체, 대강, 보강을 신청합니다. 서비스 운영자는 학교를 등록하고 외부 개발자를 관리합니다. 외부 개발자를 위한 개발자 포털도 이 저장소에 있습니다.

## 기술 구성

- Next.js 16 (App Router), React 19, TypeScript
- Turquoise 디자인 시스템 (`packages/shared/src/design`), SEED 부품 (`@seed-design/react`)
- 테스트: Vitest, Testing Library

## 구성

| 위치 | 내용 |
|---|---|
| `apps/web` | 학생, 교사, 운영자가 쓰는 웹 |
| `apps/developer` | 개발자 포털. 따로 배포합니다. 아래 "개발자 포털" 참고 |
| `packages/shared` | 두 앱이 함께 쓰는 코드 |

`apps/web/src`는 다음과 같습니다.

| 위치 | 내용 |
|---|---|
| `app` | 주소별 화면과 `/api` |
| `server` | 로그인하는 사람의 종류(`realms.ts`)와 학생의 조회 |
| `student`, `teacher`, `operator` | 학생, 교사와 학교 관리자, 운영자 화면 |
| `shared` | 시간표와 공지를 다루는 코드. 학생과 교사 화면이 함께 쓴다 |
| `components` | 시간표와 공지의 부품 |

`packages/shared`는 다음과 같습니다.

| 위치 | 내용 |
|---|---|
| `src/components` | 입력칸, 확인 창, 알림, 로그인 화면의 틀 |
| `src/apiKeys.ts` | API 키의 모양과 승인할 조회의 이름. 개발자, 관리자, 운영자 화면이 함께 쓴다 |
| `src/server` | 웹 서버에서만 쓰는 코드. 로그인 쿠키, `Uranus-School-Server` 호출, 보안 헤더 |
| `src/design` | Turquoise의 스타일과 글꼴 |
| `src/testing` | 테스트 준비와 서버 대신 답하는 코드 |
| `next.ts`, `vitest.ts` | 두 앱의 Next.js와 테스트 설정 |

공용 코드는 빌드하지 않고 `@uranus/shared/...`로 바로 불러옵니다. 한 앱에서만 쓰는 코드는 그 앱에 둡니다. 라이선스 고지는 앱마다 함께 배포해야 하므로 두 앱의 `public/licenses`에 같은 내용을 둡니다.

부품과 스타일은 `Uranus-School-PC`에서 가져와 이 저장소에서 따로 관리합니다.

## 실행

Node.js 24와 pnpm 10이 필요합니다. `Uranus-School-Server`를 먼저 실행합니다.

```powershell
pnpm install
pnpm dev             # 웹
pnpm dev:developer   # 개발자 포털
```

학생 화면은 <http://localhost:3000>이고, 교사 화면은 <http://localhost:3000/teacher>, 운영자 화면은 <http://localhost:3000/operator>입니다. 운영자 화면은 다른 화면에서 연결하지 않습니다. 개발자 포털은 <http://localhost:3001>입니다.

## 설정

| 환경 변수 | 설명 |
|---|---|
| `URANUS_API_URL` | `Uranus-School-Server`의 주소. 개발할 때는 `http://localhost:8080`이 기본이고, 운영할 때는 반드시 정해야 합니다. 브라우저에는 보내지 않습니다. |
| `URANUS_DEVELOPER_URL` | 개발자 포털의 주소. GitHub에서 돌아올 주소를 만들 때 씁니다. 개발할 때는 `http://localhost:3001`이 기본이고, 운영할 때는 반드시 정해야 합니다. |
| `URANUS_PUBLIC_API_URL` | 개발자 문서에 적을 API의 주소. 외부 프로그램이 인터넷에서 부를 수 있는 `Uranus-School-Server`의 주소입니다. 개발할 때는 `http://localhost:8080`이 기본이고, 운영할 때는 반드시 정해야 합니다. |

`URANUS_DEVELOPER_URL`과 `URANUS_PUBLIC_API_URL`은 개발자 포털에서만 씁니다.

## 배포

`main`에 병합하면 GitHub Actions가 두 앱의 이미지를 GHCR에 올립니다. Portainer에서는 Stacks → Add stack → Git Repository에서 이 저장소와 compose 파일을 지정하고 환경 변수를 입력합니다. 두 앱은 스택을 따로 만들며, 개발자 포털은 쓰지 않으면 만들지 않아도 됩니다.

| 앱 | Compose path | 기본 포트 | 환경 변수 |
|---|---|---|---|
| 웹 | `compose.web.yaml` | 3030 (`WEB_PORT`) | `URANUS_API_URL` |
| 개발자 포털 | `compose.developer.yaml` | 3031 (`DEVELOPER_PORT`) | `URANUS_API_URL`, `URANUS_DEVELOPER_URL`, `URANUS_PUBLIC_API_URL` |

- `URANUS_API_URL`에는 도메인이 아니라 `http://서버의 내부 IP:3020`을 적습니다. 도메인을 적으면 아래 "접속한 주소"의 조건을 지키지 못할 수 있습니다.
- Nginx Proxy Manager에서 도메인을 `http://서버의 내부 IP:3030`(포털은 3031)으로 연결하고 SSL 인증서를 발급합니다. 로그인 쿠키는 HTTPS에서만 저장됩니다.
- 이 포트는 인터넷에 바로 열지 않습니다.
- 업데이트할 때는 스택의 Pull and redeploy에서 Re-pull image and redeploy를 켭니다.

## 접속한 주소

서버는 틀린 학교 코드를 접속한 주소마다 셉니다. 웹과 개발자 포털의 서버는 `X-Forwarded-For`를 `Uranus-School-Server`에 그대로 넘기므로, 운영할 때는 다음을 지켜야 합니다.

- 웹 앞에 프록시를 두고, 프록시가 `X-Forwarded-For`에 접속한 주소를 덧붙이거나 새로 적게 합니다. 웹 서버를 인터넷에 바로 열면 접속한 사람이 이 헤더를 꾸며 주소를 속일 수 있습니다.
- 웹 서버와 `Uranus-School-Server`는 사설망으로 연결합니다. 서버는 사설망에서 온 헤더만 믿습니다.

## 학생 화면

- 이름이나 학번을 받지 않습니다. 학교 코드, 반, 고른 과목, 마지막으로 받은 시간표와 공지, 읽은 공지는 그 브라우저에만 저장합니다. '바꾸기'의 '이 브라우저에서 지우기'로 모두 지울 수 있습니다.
- 화면으로 돌아올 때와 5분마다 바뀐 것이 있는지 확인합니다. 연결이 끊기면 마지막으로 받은 내용을 보여줍니다. 인터넷 없이 처음부터 열리지는 않습니다.
- 보던 화면은 주소에 적어 뒤로 가기로 돌아올 수 있습니다.

## 교사 화면

- 내 시간표, 학교 시간표, 교체·신청, 공지를 씁니다. 관리자는 교체, 대강, 보강을 승인하고, 공지를 고정하고, 외부 개발자의 API 키를 승인하거나 중지할 수 있습니다. 시간표 편성, 대강과 보강의 직접 입력, 수업 삭제, 학교 설정은 PC의 교사용 앱에서만 합니다.
- 받은 시간표와 공지는 열려 있는 동안만 기억하고 브라우저에 저장하지 않습니다. 브라우저에는 읽은 공지의 번호, 마지막으로 본 시간표의 번호, 로그인 유지를 골랐을 때의 학교 코드만 남습니다.
- `/api/teacher`는 웹에서 쓰는 주소만 서버에 넘깁니다. 화면을 추가하면 `apps/web/src/app/api/teacher/[...path]/route.ts`에도 주소를 추가해야 합니다.
- 쓰던 내용이 있을 때 뒤로 가기를 누르면 먼저 묻습니다. Next.js보다 먼저 받아야 하므로 `apps/web/src/instrumentation-client.ts`에서 등록합니다.

## 운영자 화면

- **학교:** 학교를 등록하고 학교 관리자 계정을 발급합니다.
- **개발자:** GitHub으로 가입한 개발자의 키와 호출 수를 보고, 키를 중지하거나 개발자를 제한합니다. 이유를 꼭 적어야 하며 개발자가 볼 수 있습니다.

## 개발자 포털

소개, API 문서, 시험해 보기는 누구나 보고, 내 키는 GitHub으로 로그인해야 합니다. `apps/developer/src`는 다음과 같습니다.

| 위치 | 내용 |
|---|---|
| `docs` | 조회의 설명(`endpoints.ts`), 응답 예(`samples.json`) |
| `keys` | 키 목록, 만들기, 신청, 재발급, 삭제, 사용량 |
| `try` | 시험해 보기 |
| `portal` | 위쪽 메뉴와 여러 화면이 함께 쓰는 것 |
| `server` | GitHub 로그인과 포털의 설정 |

- **GitHub 로그인을 쓰려면** GitHub의 Settings → Developer settings → OAuth Apps에서 앱을 만들고, Authorization callback URL에 포털의 주소(개발할 때는 `http://localhost:3001`)를 적습니다. Client ID와 Client secret은 포털이 아니라 `Uranus-School-Server`의 `URANUS_GITHUB_CLIENT_ID`, `URANUS_GITHUB_CLIENT_SECRET`에 넣습니다.
- 로그인을 시작할 때 `state`와 PKCE 값을 10분짜리 쿠키에 담고, 돌아왔을 때 맞는지 확인합니다.
- 시험해 보기는 적은 키를 포털의 서버를 거쳐 `/api/open/v1`에 보냅니다. 키는 저장하거나 기록하지 않습니다. 실제로 부르므로 호출 수에 들어갑니다.
- 서버에 조회를 추가하면 `endpoints.ts`와 `samples.json`에도 추가합니다. 응답 예는 실제 서버의 응답에서 배열을 하나씩만 남긴 것입니다.

## 로그인

- 토큰은 `HttpOnly`, `SameSite=Strict`, `Secure` 쿠키에만 있고 브라우저의 코드는 읽을 수 없습니다. 브라우저는 웹 서버의 `/api`만 호출하고, 웹 서버가 토큰을 붙여 `Uranus-School-Server`에 넘깁니다(`packages/shared/src/server/gateway.ts`).
- 다른 사이트가 보낸 요청을 막기 위해, 값을 바꾸는 요청에는 `x-uranus: web` 헤더가 있어야 합니다. `packages/shared/src/api.ts`의 `request`가 붙입니다.
- 갱신 토큰은 한 번만 쓸 수 있습니다. 여러 요청이 함께 와도 갱신은 한 번만 하고, 예전 쿠키로 늦게 온 요청에도 1분 동안 같은 결과를 줍니다. 이 기록은 웹 서버의 메모리에 있으므로, 웹 서버를 여러 대 운영하려면 같은 브라우저의 요청을 같은 서버로 보내야 합니다.
- 교사는 로그인 유지를 고르면 30일, 고르지 않으면 브라우저를 닫을 때까지 로그인합니다. 운영자는 늘 브라우저를 닫으면 끝납니다. 개발자는 30일 동안 로그인합니다.

## 보안 헤더

`packages/shared/src/server/proxy.ts`가 화면마다 새 `nonce`를 만들어 우리가 넣은 스크립트만 실행하게 합니다(CSP). 그래서 화면을 미리 만들어 두지 않고 요청마다 그립니다.

## 검사

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## 디자인

- Turquoise 스타일은 `@seed-design/css` 3.7.1을 고친 것입니다. 부품이 원래 SEED 스타일을 불러오지 않도록 `packages/shared/next.ts`에서 비웁니다. `@seed-design` 버전을 올릴 때는 Turquoise 스타일도 같은 버전으로 맞춰야 합니다.
- 좁은 화면(760px 이하)에서는 목록과 내용을 번갈아 보여줍니다.
