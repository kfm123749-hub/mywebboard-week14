# myWebBoard · 웹프로그래밍 기말 프로젝트

Express와 EJS로 만든 회원제 게시판입니다. 회원가입, 로그인 세션, 글쓰기·보기·수정·삭제, 페이지 나누기를 구현했습니다.

- 배포 주소: https://mywebboard-week14.onrender.com
- DB: 수업 실습 MariaDB (`user`, `board` 테이블)

## 주요 기능

| 주소 | 동작 |
| --- | --- |
| `/` | 로그인 안 했으면 로그인 페이지, 했으면 게시판 목록으로 이동 |
| `/users/reg` | 회원가입 (필수값 검사, 중복 아이디 처리) |
| `/users/login` | 로그인 후 게시판 목록으로 이동, 회원가입 링크 제공 |
| `/users/logout` | 세션 삭제 후 로그인 페이지로 이동 |
| `/board/list` | 최신 글부터 5개씩 표시, 이전·다음 페이지 이동 |
| `/board/write` | 세션의 로그인 아이디로 글 등록 후 목록으로 이동 |
| `/board/view/:idx` | 글 보기, 작성자가 아닐 때만 조회수 증가, 보던 목록 페이지로 돌아가기 |
| `/board/edit/:idx` | 작성자만 수정 가능, 수정 후 목록으로 이동 |
| `/board/del/:idx` | 작성자만 삭제 가능, 삭제 후 목록으로 이동 |

`/board`로 시작하는 모든 페이지는 로그인하지 않으면 로그인 페이지로 이동합니다.

## 추가 구현

- 로그아웃 기능과 목록 상단의 「○○님 환영합니다」 표시
- `public/styles.css`로 전체 페이지 디자인 적용 (Pretendard 폰트, 카드형 표, 버튼 스타일)
- 다른 사람의 글을 주소로 직접 수정·삭제하려 하면 403으로 차단
- 글 내용의 HTML 태그를 그대로 실행하지 않고 글자로 출력

## 폴더 구성

```
index.js            서버 설정, 세션, 라우터 연결
db/dbConnect.js     MariaDB 연결 풀
routes/userRoutes.js   회원가입, 로그인, 로그아웃
routes/boardRoutes.js  게시판 목록, 쓰기, 보기, 수정, 삭제
views/              EJS 화면 12개
public/styles.css   공통 스타일
```

## 실행

```sh
npm ci
npm start
```

`.env.example`을 참고해 `.env`에 DB 접속 정보(`DBHOST`, `DBUSER`, `DBPASSWD`, `DATABASE`)를 넣습니다. Render에서는 같은 값을 Environment 설정에 넣습니다. 빌드 명령은 `npm ci`, 시작 명령은 `npm start`입니다.

## DB 테이블

```sql
CREATE TABLE user (
  userid VARCHAR(20) PRIMARY KEY,
  passwd VARCHAR(100),
  name VARCHAR(40),
  email VARCHAR(100),
  reg_date DATETIME
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE board (
  idx INT AUTO_INCREMENT PRIMARY KEY,
  userid VARCHAR(20),
  title VARCHAR(200),
  content TEXT,
  hit INT DEFAULT 0,
  reg_date DATETIME,
  reg_ip VARCHAR(50)
) DEFAULT CHARSET=utf8mb4;
```

수업 참고 코드: [교수님 myWebBoard](https://github.com/blumin7/myWebBoard)
