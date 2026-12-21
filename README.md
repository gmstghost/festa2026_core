# 축제 부스 운영 프로그램

입장 키오스크, 부스 점수 입력, 게임 자동 연동, 전광판, 관리자 화면이 하나로 묶인 HTML 프로그램입니다.
DB는 **Firebase Realtime Database 무료(Spark) 요금제**를 씁니다. 카드 등록 없이 구글 계정만 있으면 됩니다.

## 작업 현황 (2026-12-20 기준)

### 완료
- 중앙 프로그램(`index.html`): 입장 키오스크, 부스 점수 입력, 전광판(총점, 게임별), 관리자 화면(현황, 순위, 학생 조회, 기록, 설정, 데이터)
- 공통 규칙: 학번당 입장 1회, 게임별 1회(트랜잭션), 자동 연동 게임은 시작할 때 시도 차감
- 연동 라이브러리: HTML/JS용 `booth-sdk.js`, 파이썬용 `python/booth_db.py`
- 홀짝 예시 게임(`game-example.html`)
- Firebase 프로젝트(`card2026-festa`, 싱가포르) 연결 정보를 `config.js`에 넣음 → **데모 모드가 아니라 실제 DB에 저장됩니다**
- 레이저총을 수동 입력에서 **자동 연동**으로 변경 (`config.js`의 `input: "auto"`)
- **보안 강화 (코드 준비 완료, Firebase 적용 전)**: 로그인한 계정만 DB를 읽고 쓰도록 변경
  - 새 보안 규칙(`database.rules.json`): 부스 계정은 새 기록 추가만, 설정·명단·점수 수정·초기화는 관리자 계정만. 로컬 에뮬레이터로 37개 경우 검증
  - 로그인 화면: **아이디 + 비밀번호** (`booth`, `admin`). 아이디 뒤에 `config.js`의 `loginDomain`을 붙여 Firebase 계정으로 로그인
  - 파이썬 `booth_db.py`도 로그인 지원 (환경변수 `BOOTH_API_KEY`, `BOOTH_USER`, `BOOTH_PASSWORD`)
  - CONTRIBUTING.md에 REST 직접 연동 시 로그인(ID 토큰) 방법 추가

### 게임별 연동 상태

| 게임 | id | 방식 | 상태 |
|---|---|---|---|
| 레이저총 | `laser` | 자동 연동 | 게임 프로그램에 연동 코드 넣기 전 (게임 제작 도구 확인 필요) |
| 자세 따라하기 | `pose` | 자동 연동 (파이썬) | 연동 완료 |
| 홀짝 | `oddeven` | 자동 연동 (HTML) | 연동 완료 |
| 탄막 피하기 | `bullet` | 자동 연동 (HTML) | 연동 라이브러리만 준비, 게임 코드에 적용 전 |
| 가위바위보 | `rps` | 수동 입력 (부스 폰) | 사용 가능 |

### 남은 일
- [ ] 레이저총 게임에 연동 코드 넣기 (`BoothSDK` 또는 `booth_db.py`)
- [ ] 자세 따라하기, 탄막 피하기 게임에 연동 코드 넣기
- [x] **로그인 방식 보안 규칙 적용** (아래 '1-1. 로그인 계정과 보안 규칙'). 순서를 지켜야 기존 기기가 멈추지 않아요.
  - [x] 새 코드 배포 (GitHub push, 노트북 폴더 덮어쓰기. `vendor/firebase-auth-compat.js` 포함)
  - [x] Authentication → 이메일/비밀번호 로그인 켜기
  - [x] 계정 2개 만들기: `booth@card2026-festa.app`, `admin@card2026-festa.app`
  - [x] Realtime Database에 `admins/{관리자 UID}: true` (불리언) 추가
  - [x] 승인된 도메인에 `gmstghost.github.io` 있는지 확인
  - [x] 모든 기기·게임에서 로그인 확인 (부스 `booth`, 본부 `admin`, 파이썬 게임은 환경변수)
  - [x] 마지막에 규칙 탭에 `database.rules.json` 게시 → `…/roster.json`이 `Permission denied`인지 확인
- [ ] **API 키 정리**: Google Cloud에 "Browser key"가 2개 있음 (12/19, 12/20 생성)
  - [ ] `config.js`의 `apiKey`와 앞부분을 비교해서 어느 키를 쓰는지 확인
  - [ ] 12/20 키가 다른 웹 게임 연결 때 생긴 것인지 확인 (프로젝트 설정 → 내 앱, 로그 탐색기 `CreateKey`)
  - [ ] 쓰지 않는 키는 삭제, 쓰는 키는 HTTP 리퍼러 + API 제한 걸기
  - [ ] 리퍼러 제한을 걸었다면 파이썬 게임에 `BOOTH_REFERER` 설정, `file://`로 여는 기기는 GitHub Pages 주소로 바꾸기
- [ ] 이 프로젝트 DB를 쓰는 **다른 웹 게임**이 있으면, 규칙 게시 전에 로그인하도록 바꾸기 (`booth-sdk.js` 사용 또는 `booth` 계정 로그인 추가)
- [x] GitHub 비밀 정보 스캔 경고(#1, Firebase API 키) → 키 제한 후 **Close as "Won't fix"**
- [x] GitHub Pages로 올려서 휴대폰 접속 주소 만들기
- [x] 학번 규칙 결정: 5자리(예: `10305`), 학생 명단 사용 안 함
- [ ] 관리자 → 설정: 비밀번호 2개 바꾸기(처음 값 `0000`), 가위바위보 최대 점수
- [ ] 실제 DB로 테스트한 뒤 관리자 → 데이터 → **전체 초기화**로 테스트 데이터 지우기
- [ ] 축제 당일 기기 배치, 기기별 이름 저장

## 파일 구성

| 파일 | 하는 일 |
|---|---|
| `index.html` | 중앙제어 프로그램을 여는 파일. `css/`와 `js/`를 순서대로 불러와요. |
| `css/` | 화면 디자인. 공통(`base`, `components`)과 화면별 파일 |
| `js/` | 화면 동작. 공통 코드와 화면별 파일 (아래 표 참고) |
| `config.js` | **설정 파일.** Firebase 연결 정보와 게임 목록. 이 파일만 고치면 됩니다. |
| `booth-sdk.js` | 공용 코어 + HTML/JS 게임 연동 라이브러리 (홀짝, 탄막 피하기 등) |
| `game-example.html` | SDK로 만든 홀짝 게임 예시. 그대로 써도 되고 연동 방법을 참고해도 돼요. |
| `python/booth_db.py` | 파이썬 게임 연동 모듈 (자세 따라하기). 표준 라이브러리만 써서 설치할 것 없음. |
| `database.rules.json` | Firebase 보안 규칙 (콘솔에 붙여넣기). 로그인한 계정만 읽고 쓸 수 있어요. |
| `CONTRIBUTING.md` | 게임 DB 연동 가이드 (새 게임 추가, REST 직접 연동, 테스트) |
| `vendor/` | Firebase 라이브러리 사본(앱, DB, 로그인). 인터넷 CDN이 막혀도 동작하도록 같이 둡니다. |

### 고치고 싶은 화면 찾기

| 화면 | 주소 | 동작 | 디자인 |
|---|---|---|---|
| 홈 | `#/` | `js/views/home.js` | `css/home.css` |
| 입장 키오스크 | `#/kiosk` | `js/views/kiosk.js` | `css/kiosk.css` |
| 부스 선택, 점수 입력 | `#/booth` | `js/views/booth.js` | `css/booth.css` |
| 총점 전광판 | `#/board` | `js/views/board.js` | `css/board.css` |
| 게임별 전광판 | `#/games` | `js/views/game-board.js` | `css/board.css` |
| 운영 시간표 | `#/shift` | `js/views/shift.js`, 이미지 저장은 `js/views/shift-image.js` | `css/shift.css` |
| 관리자 | `#/admin` | `js/views/admin/index.js`(틀)과 탭별 파일 `dash`(현황), `rank`(순위), `student`(학생 조회), `log`(기록), `settings`(설정), `data`(데이터) | `css/admin.css` |

공통 코드: `js/app.js`(공유 이름 공간 `BoothApp`), `js/util.js`(작은 도구), `js/router.js`(화면 전환), `js/ui.js`(토스트, 모달, 키패드), `js/auth.js`(화면 비밀번호), `js/main.js`(시작)

- 새 파일을 만들면 `index.html`에 `<script>`나 `<link>`를 추가하세요. **불러오는 순서**가 중요해요: 공통 → 화면 → `js/main.js`.
- `index.html`을 더블클릭해도 열리도록 일반 `<script>`를 써요. `import`/`export`(ES 모듈)로 바꾸면 그렇게 열 수 없어요.
- 기기에 옮길 때는 `index.html`만이 아니라 **폴더 전체**를 복사하세요.

## 0. 먼저 둘러보기 (데모 모드)

`config.js`의 `firebase: null` 상태 그대로 `index.html`을 크롬으로 열면 **데모 모드**로 동작합니다.
이 브라우저 안에만 저장돼서 다른 기기와 공유되진 않지만, 모든 화면을 미리 써볼 수 있어요.

- 관리자 비밀번호, 부스 관리자 비밀번호: 처음엔 둘 다 `0000`
- 관리자 → 데이터 → **테스트 데이터 만들기**를 누르면 가상 학생 30명이 생겨요. 전광판, 순위를 확인해 보세요.
- 테스트가 끝나면 관리자 → 데이터 → **전체 초기화**

## 1. Firebase 준비 (무료, 15분)

1. https://console.firebase.google.com 에서 **프로젝트 만들기** (Google 애널리틱스는 꺼도 돼요)
2. 왼쪽 메뉴(또는 '모든 제품')에서 **Realtime Database** → **데이터베이스 만들기**
   - 위치: **싱가포르 (asia-southeast1)** 추천 (한국과 가까움)
   - 보안 규칙: **잠금 모드로 시작**
3. 아래 **1-1. 로그인 계정과 보안 규칙**을 따라 계정을 만들고 규칙을 게시하세요.
4. 프로젝트 설정(톱니바퀴) → **내 앱** → 웹 아이콘 `</>` → 앱 이름 아무거나 → 나오는 `firebaseConfig`를 복사
5. `config.js`의 `firebase: null`을 복사한 내용으로 바꾸기:

```js
firebase: {
  apiKey: "AIzaSy...",
  authDomain: "card-booth.firebaseapp.com",
  databaseURL: "https://card-booth-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "card-booth",
  appId: "1:...:web:..."
},
```

> `databaseURL`이 없으면 Realtime Database 페이지 맨 위에 보이는 주소(`https://…firebasedatabase.app`)를 직접 넣으세요. 이게 없으면 시작이 안 됩니다.

### 1-1. 로그인 계정과 보안 규칙

DB는 **로그인한 기기만** 읽고 쓸 수 있어요. 계정은 두 개이고, 로그인 화면에서는 **아이디 + 비밀번호**로 들어갑니다.

| 계정 | 로그인 아이디 | Firebase에 만들 이메일 | 쓰는 곳 | 할 수 있는 일 |
|---|---|---|---|---|
| 부스 계정 | `booth` | `booth@card2026-festa.app` | 키오스크, 부스 폰, 전광판, 게임 노트북 | 입장 등록, 점수 저장, 되돌리기 |
| 관리자 계정 | `admin` | `admin@card2026-festa.app` | 본부 노트북 | 위 + 설정, 명단, 점수 수정·삭제, 백업 복원, 전체 초기화, 기록 보기 |

> Firebase는 이메일 형식으로만 계정을 만들 수 있어서, 아이디 뒤에 `config.js`의 `loginDomain`(`card2026-festa.app`)을 자동으로 붙여 로그인해요. 실제로 메일을 받는 주소가 아니어도 됩니다. 비밀번호를 잊으면 콘솔 → Authentication → 사용자에서 바꾸세요(재설정 메일은 못 받아요).

1. Firebase 콘솔 → **Authentication** → 시작하기 → 로그인 방법 → **이메일/비밀번호** 사용 설정 → 저장
2. Authentication → **사용자** → 사용자 추가 → 위 표의 **이메일**(`booth@card2026-festa.app`, `admin@card2026-festa.app`)로 두 계정을 만들기 (비밀번호는 각각 다르게, 길게)
3. 사용자 목록에서 **관리자 계정의 사용자 UID**를 복사
4. Realtime Database → **데이터** 탭 → 맨 위 경로 옆 `+` → 키 `admins` 를 만들고, 그 아래에 키 `{복사한 UID}`, 값 `true`
   ```
   admins
     └─ Xy12AbC...(관리자 UID): true
   ```
   - 값은 문자열 `"true"`가 아니라 **불리언 true** 여야 해요.
   - 관리자를 늘리려면 UID를 더 추가하면 돼요. 이 목록은 콘솔에서만 바꿀 수 있어요.
5. Realtime Database → **규칙** 탭 → 내용을 모두 지우고 `database.rules.json` 내용을 붙여넣기 → **게시**
6. 각 기기에서 `index.html`을 열면 로그인 화면이 떠요. 아이디(`booth` 또는 `admin`)와 비밀번호를 넣으세요. 한 번 로그인하면 그 기기(브라우저)에 기억됩니다. 처음 화면 아래에서 로그아웃할 수 있어요.

> 이미 쓰던 DB에 적용할 때는 **새 코드를 모든 기기에 먼저 올린 뒤**(로그인 화면이 뜨는지 확인) 5번의 규칙을 게시하세요. 순서를 바꾸면 그 사이 옛 코드가 깔린 기기는 DB에 접근하지 못해요.

무료 요금제 제한: 동시에 연결된 기기(브라우저 탭) **100개**까지. 축제 부스 기기 10~20대면 충분합니다. 저장 용량과 전송량도 학생 수천 명 규모에서 넉넉해요.

## 2. 기기에 올리기

**노트북**은 폴더째 복사해서 `index.html`을 크롬으로 열면 됩니다.

**휴대폰**(부스 관리자)은 인터넷 주소가 필요해요. 가장 쉬운 방법은 **GitHub Pages**(무료)입니다.
1. GitHub에 새 저장소(public)를 만들고 이 폴더의 파일을 모두 올리기
2. 저장소 Settings → Pages → Branch `main` / `(root)` → Save
3. 1~2분 뒤 `https://아이디.github.io/저장소이름/` 주소가 생겨요. 휴대폰에서 열고 홈 화면에 추가해 두세요.

## 3. 축제 당일 배치

주소 뒤에 붙이는 부분(`#/…`)으로 화면이 정해져요. 각 기기에서 처음 화면 아래 **이 기기 이름**을 저장해 두면 기록에 누가 입력했는지 남습니다.

| 기기 | 주소 | 비고 |
|---|---|---|
| 입구 노트북 | `index.html#/kiosk` | 처음 화면에서 '입장 키오스크'를 누르면 전체 화면. 오른쪽 위 작게 보이는 '관리'로 나가요(비밀번호). |
| 레이저총 | 게임 프로그램 (아래 4) | 자동 연동. 프로그램이 멈추면 부스 폰에서 `index.html#/booth/laser`로 비상시 수동 입력 |
| 가위바위보 부스 폰 | `index.html#/booth/rps` | 부스 계정으로 로그인, 부스 관리자 비밀번호 한 번 입력하면 그 폰은 기억해요. |
| 본부석 선생님 컴퓨터, 모니터 1: 총점 전광판 | `index.html#/board` | F11로 전체 화면 |
| 본부석 선생님 컴퓨터, 모니터 2: 게임별 전광판 | `index.html#/games` | 다섯 게임의 순위(상위 10명)를 각각 표시. F11로 전체 화면 |
| 운영 인원 폰, 본부 | `index.html#/shift` | 운영 시간표(1타임, 2타임)와 프로그램 총괄 · AS 담당자 연락처. 부스 관리자 비밀번호로 열고, **관리자 계정**에서만 고칠 수 있어요. |
| 본부 노트북 | `index.html#/admin` | **관리자 계정**으로 로그인. 현황, 순위, 수정, 설정, 백업 |
| 자세 따라하기 | 파이썬 게임 (아래 4-2) | |
| 홀짝, 탄막 피하기 | HTML 게임 (아래 4-1) | |

**선생님 컴퓨터 한 대로 전광판 두 개 띄우기**
1. 모니터 두 대를 연결하고 `Windows 키 + P` → **확장**을 고르기 (복제로 두면 두 모니터에 같은 화면이 나와요)
2. 크롬에서 `index.html#/board`를 열고, `Ctrl + N`으로 **새 창**을 하나 더 열어 `index.html#/games`를 열기 (로그인은 한 번만 하면 돼요)
3. 창을 하나씩 각 모니터로 옮기고, 창마다 한 번 클릭한 뒤 **F11**
4. 행사 중에 꺼지지 않게 Windows 설정 → 전원에서 화면 끄기와 절전을 **안 함**으로 바꾸기

**축제 전에 관리자 → 설정에서 꼭 할 것**
- 비밀번호 두 개 바꾸기 (처음 값 `0000`)
- 학번 자릿수 확인 (기본 5자리, 예: `10305`)
- 가위바위보 **최대 점수** 정하기 (85를 855로 잘못 누르는 실수 방지)
- (선택) 학생 명단 붙여넣기 → 명단에 이름이 있으면 입구에서 이름 입력을 건너뛰고, '명단에 있는 학번만 받기'를 켜면 오타 학번을 막아요.

## 규칙: 1인 1회, 총점 = 합산

- **입장**: 학번당 한 번 등록. 같은 학번을 다시 넣으면 "이미 입장한 학번"과 함께 지금까지 점수 카드를 보여줘요. (키오스크가 점수 확인용으로도 쓰여요.)
- **게임**: 학번당 게임마다 **딱 한 번**. 부스 폰, 게임 프로그램 모두 저장 전에 DB에서 확인하고, 두 기기가 동시에 저장해도 한쪽만 성공하도록(트랜잭션) 되어 있어요.
- 자동 연동 게임은 **게임을 시작하는 순간** 시도가 차감돼요(상태: 진행 중). 중간에 그만두고 다시 하는 걸 막기 위해서예요. 끝나면 점수로 바뀝니다.
- **총점** = 레이저총 + 자세 따라하기 + 홀짝 + 탄막 피하기 + 가위바위보. 동점이면 마지막 게임을 먼저 끝낸 학생이 위.
- 기본으로 **입구에서 입장 등록한 학번만** 게임에 참여할 수 있어요. (설정에서 끌 수 있음)

**실수했을 때**
- 부스 폰에서 방금 잘못 넣은 점수 → 아래 '최근 입력'의 **되돌리기** (10분 안)
- 그 외 → 관리자 → **학생 조회** → 점수 고치기 / 삭제(재도전 허용) / 진행 중 시도 취소
- 모든 변경은 관리자 → **기록**에 남아요.

## 4. 게임 연동

게임 id는 `config.js`의 `games`에 있는 값을 씁니다: `laser`, `pose`, `oddeven`, `bullet`, `rps`

> 새 게임 추가, 다른 언어(Unity, C# 등) 직접 연동, 테스트 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)를 보세요.

### 4-1. HTML/JS 게임 (홀짝, 탄막 피하기)

`config.js`, `booth-sdk.js`, `vendor/` 를 게임 HTML과 같은 폴더에 두고:

```html
<script src="config.js"></script>
<script src="booth-sdk.js"></script>
<script>
  BoothSDK.init({ game: "bullet" });            // ① 게임 id

  async function onStartButton() {
    const player = await BoothSDK.askStudentId(); // ② 학번 입력 화면 (입장 확인, 1회 확인, 시도 차감까지)
    if (!player) return;                         //    닫기를 누르면 null
    startGame();                                 //    player.sid, player.name 사용 가능
  }

  function onGameOver(score) {
    BoothSDK.submitScore(score);                 // ③ 점수 저장 (끊겨 있으면 보관했다가 자동 재전송)
  }
</script>
```

- 학번 입력 화면은 SDK가 띄워요. 터치 키패드와 키보드 숫자 모두 됩니다.
- 게임이 오류로 끝나지 못했으면 `BoothSDK.releaseAttempt()`로 시도를 되돌릴 수 있어요.
- 완성된 예시는 `game-example.html` (홀짝)을 보세요.

### 4-2. 파이썬 게임 (자세 따라하기, OpenCV)

`python/booth_db.py`를 `game.py`와 같은 폴더에 복사하고, `game.py`에 아래 부분만 추가합니다.
학번은 게임 창에서 **숫자키 → Enter**로 입력하고, 확인되면 기존처럼 **SPACE**로 시작해요.

```python
from booth_db import BoothDB, StudentIdInput
DB_URL = "https://card-booth-default-rtdb.asia-southeast1.firebasedatabase.app"  # config.js의 databaseURL
# 로그인 정보는 코드에 쓰지 말고 실행 전에 환경변수로 넣으세요 (아래 참고)

class PoseGameController:
    def __init__(self):
        ...  # 기존 코드
        self.gate = StudentIdInput(BoothDB(DB_URL, game="pose", device="자세 따라하기 노트북"))

    def _finish(self, now, success):
        self.success = success
        self.final_score = self.score if success else self.best_score
        self.gate.submit(self.final_score)      # 추가: 점수 저장 (뒤에서 저장해서 화면이 안 멈춰요)
        self._set_state(pr.STATE_RESULT, now)

    def handle_key(self, key, now):
        if key in (ord('q'), 27):
            return False
        if self.state in (pr.STATE_WAIT, pr.STATE_RESULT) and self.gate.handle_key(key):
            return True                         # 추가: 숫자 / Backspace / Enter 처리
        if key == ord(' ') and self.state in (pr.STATE_WAIT, pr.STATE_RESULT) and self.gate.ready:
            self.gate.mark_playing()            # 추가: 학번 확인된 경우에만 시작
            self.start_challenge(now)
        return True
```

`ui/screens.py`의 `draw_wait` 맨 아래(`_player_status_line` 위)에 두 줄을 넣으면 입력 중인 학번과 안내 문구가 보여요:

```python
    text.add("학번 " + (g.gate.display or "_____"), (w // 2, h * 0.72), 48 * s, WHITE, outline=int(3 * s))
    text.add(g.gate.message, (w // 2, h * 0.77), 28 * s, YELLOW, outline=2)
```

- 점수는 정수로 반올림해서 저장해요(87.4 → 87).
- 인터넷이 끊겨서 못 보낸 점수는 `booth_pending_pose.json`에 보관했다가 다음 학번 확인 때 다시 보내요.
- **로그인**: 게임 노트북에서 실행하기 전에 부스 계정을 환경변수로 넣어요. (`BoothDB(..., api_key=, user=, password=)`로 직접 넣어도 되지만, 그 파일은 저장소에 올리지 마세요.)
  ```bat
  :: Windows 명령 프롬프트 (한 번만, 창을 새로 열면 적용)
  setx BOOTH_API_KEY "config.js의 apiKey"
  setx BOOTH_USER "booth"
  setx BOOTH_PASSWORD "부스 계정 비밀번호"
  ```
- 연결 테스트: `python booth_db.py <databaseURL> 10305`

### 4-3. 그 밖의 도구 (스크래치, 엔트리, 마이크로비트 등)

직접 연동이 어려우면 `config.js`에서 그 게임의 `input`을 `"manual"`로 바꾸고 부스 폰으로 점수를 입력하세요.
자동 연동 게임도 프로그램이 멈추면 부스 폰의 '비상시 수동 입력'으로 계속 진행할 수 있어요.

## 문제 해결

| 증상 | 확인할 것 |
|---|---|
| "시작하지 못했어요" | `config.js`의 `databaseURL`, 인터넷 연결, 규칙을 게시했는지 |
| "권한이 없어요" | 그 기기에 로그인한 계정. 관리자 기능은 관리자 계정이어야 하고, 관리자 UID가 `admins`에 `true`로 들어 있어야 해요. |
| 로그인 화면에서 "이 주소에서는 로그인할 수 없어요" | Authentication → 설정 → **승인된 도메인**에 GitHub Pages 주소(`아이디.github.io`) 추가. API 키를 웹사이트로 제한했다면 그 주소도 허용 목록에 있는지 |
| 파이썬 게임 "DB가 로그인을 요구해요" | `BoothDB(...)`에 `api_key`, `user`, `password`를 넣었는지 (또는 환경변수 `BOOTH_USER` 등) (4-2 참고) |
| 화면 위 "연결 끊김" | 와이파이. 학교 와이파이가 막히면 휴대폰 핫스팟을 쓰세요. 끊긴 동안 부스 입력은 저장되지 않아요. |
| 학번 확인이 안 됨 | 설정의 학번 자릿수, '입장 등록한 학번만' 옵션, 명단 옵션 |
| 학생이 '진행 중'으로 멈춤 | 관리자 → 학생 조회 → 시도 취소 |

## 보안 참고

- DB는 **로그인한 계정만** 읽고 쓸 수 있어요. 주소나 `config.js`의 `apiKey`가 알려져도, 계정 비밀번호 없이는 명단·점수를 보거나 바꿀 수 없어요. (`apiKey`는 비밀이 아니라 프로젝트 식별자예요.)
- 부스 계정으로는 **새 기록 추가**만 할 수 있어요. 끝난 점수 고치기, 입장 기록 지우기, 설정·명단 바꾸기, 전체 삭제는 관리자 계정만 할 수 있어요.
- 화면의 4자리 비밀번호(부스 관리자/관리자)는 **화면 잠금** 역할만 해요. 실제 권한은 로그인한 계정이 정해요.
- 계정 비밀번호는 저장소, 코드, 채팅방에 올리지 마세요. 파이썬 게임은 환경변수로 넣으세요(4-2).
- 부스 계정 비밀번호가 새면 Authentication → 사용자에서 비밀번호를 바꾸세요. 모든 부스 기기는 다시 로그인해야 해요.
- 축제가 끝나면 관리자 → 데이터 → **전체 백업 받기** 후, 규칙 탭에서 `".read": false`, `".write": false`로 바꿔 잠가 두세요.

## 데이터 구조 (참고)

```
admins/{UID}       true  ← 관리자 계정 목록 (콘솔에서만 수정)
settings/          행사 이름, 학번 규칙, 최대 점수, 비밀번호(해시)
roster/{학번}      이름
players/{학번}     { at: 입장 시각, by: 기기, name: 이름 }   ← 이름은 입구에서 처음 등록할 때 한 번만 받음
scores/{게임}/{학번} { score, at, by, status?: "playing" }
log/{자동 키}      활동 기록
```

## 라이선스

이 프로젝트는 [MIT 라이선스](LICENSE)를 따릅니다. Copyright (c) 2026 사곡고등학교 CARD (안제욱)

단, `vendor/`의 Firebase JavaScript SDK는 Google의 저작물이며 [Apache License 2.0](vendor/LICENSE)을 따릅니다.

# festa2026_core
