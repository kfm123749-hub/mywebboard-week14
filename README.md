# myWebBoard · 웹프로그래밍 14주차

Express와 EJS를 사용해 회원가입, DB 조회와 저장, 로그인 세션, 게시판 글쓰기를 구현했습니다. 공개 시연 첫 화면에서 게시글을 바로 볼 수 있습니다. 수업의 20개 게시글 준비를 반영해 시연 DB에 번호가 붙은 예시 글 20개를 생성합니다.

| 주소 | 동작 |
| --- | --- |
| `/` 또는 `/board/list` | 최신 글부터 5개씩 표시, 이전·다음 페이지 이동 |
| `/users/reg` | 필수값 검사, 중복 아이디 처리, 비밀번호 해시 저장 |
| `/users/login`, `/users/info` | 로그인과 세션에 저장된 사용자 확인 |
| `/board/write` | 로그인한 사용자로 게시글 저장 |
| `/board/view/20` | 게시글 본문과 조회수 확인 |

시연 계정은 `demo` / `Week14-demo!`입니다. 공개 페이지에서 회원가입을 시험할 때는 예시 이름과 이메일을 사용하세요.

## 실행

```sh
npm ci
npm start
```

로컬 주소는 `http://localhost:3000`입니다. Node 24의 SQLite를 기본 시연 DB로 사용합니다. Render 무료 서비스의 로컬 DB와 로그인 세션은 서비스가 재시작되면 초기화될 수 있습니다. 처음 실행할 때 예시 글이 다시 만들어집니다.

수업과 같은 MySQL 계열 DB로 실행하려면 빈 실습 DB에서 `schema.sql`을 실행하고 `.env.example`에 나열한 DB 환경 변수를 설정합니다. `DBHOST`가 설정되면 앱은 MySQL 연결 풀을 사용합니다. Render 빌드 명령은 `npm ci`, 시작 명령은 `npm start`, 상태 확인 경로는 `/health`입니다.

수업 참고 코드 [교수님 myWebBoard 12월 1일 버전](https://github.com/blumin7/myWebBoard/tree/ad8e9efd87c99b39999f39fee57ecf334fdf9045).
