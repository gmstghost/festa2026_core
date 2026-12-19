# 축제 부스 운영 프로그램

입장 키오스크, 부스 점수 입력, 게임 자동 연동, 전광판, 관리자 화면이 하나로 묶인 HTML 프로그램입니다.
DB는 **Firebase Realtime Database 무료(Spark) 요금제**를 씁니다. 카드 등록 없이 구글 계정만 있으면 됩니다.

## 작업 현황 (2026-12-19 기준)

### 완료
- 중앙 프로그램(`index.html`): 입장 키오스크, 부스 점수 입력, 전광판, 관리자 화면(현황, 순위, 학생 조회, 기록, 설정, 데이터)
- 공통 규칙: 학번당 입장 1회, 게임별 1회(트랜잭션), 자동 연동 게임은 시작할 때 시도 차감
- 연동 라이브러리: HTML/JS용 `booth-sdk.js`, 파이썬용 `python/booth_db.py`
- 홀짝 예시 게임(`game-example.html`)
- Firebase 프로젝트(`card2026-festa`, 싱가포르) 연결 정보를 `config.js`에 넣음 → **데모 모드가 아니라 실제 DB에 저장됩니다**
- 레이저총을 수동 입력에서 **자동 연동**으로 변경 (`config.js`의 `input: "auto"`)

### 게임별 연동 상태

| 게임 | id | 방식 | 상태 |
|---|---|---|---|
| 레이저총 | `laser` | 자동 연동 | 게임 프로그램에 연동 코드 넣기 전 (게임 제작 도구 확인 필요) |
| 자세 따라하기 | `pose` | 자동 연동 (파이썬) | 연동 모듈만 준비, 게임 코드에 적용 전 |
| 홀짝 | `oddeven` | 자동 연동 (HTML) | 예시 게임 있음 (`game-example.html`) |
| 탄막 피하기 | `bullet` | 자동 연동 (HTML) | 연동 라이브러리만 준비, 게임 코드에 적용 전 |
| 가위바위보 | `rps` | 수동 입력 (부스 폰) | 사용 가능 |

### 남은 일
- [ ] 레이저총 게임에 연동 코드 넣기 (`BoothSDK` 또는 `booth_db.py`)
- [ ] 자세 따라하기, 탄막 피하기 게임에 연동 코드 넣기
- [x] Firebase 콘솔에 `database.rules.json` 규칙 게시
- [ ] GitHub Pages로 올려서 휴대폰 접속 주소 만들기
- [x] 학번 규칙 결정: 5자리(예: `10305`), 학생 명단 사용 안 함
- [ ] 관리자 → 설정: 비밀번호 2개 바꾸기(처음 값 `0000`), 가위바위보 최대 점수
- [ ] 실제 DB로 테스트한 뒤 관리자 → 데이터 → **전체 초기화**로 테스트 데이터 지우기
- [ ] 축제 당일 기기 배치, 기기별 이름 저장

## 파일 구성

| 파일 | 하는 일 |
|---|---|
| `index.html` | 중앙제어 프로그램. 입장 키오스크, 점수 입력, 전광판, 관리자 화면이 모두 들어 있어요. |
| `config.js` | **설정 파일.** Firebase 연결 정보와 게임 목록. 이 파일만 고치면 됩니다. |
| `booth-sdk.js` | 공용 코어 + HTML/JS 게임 연동 라이브러리 (홀짝, 탄막 피하기 등) |
| `game-example.html` | SDK로 만든 홀짝 게임 예시. 그대로 써도 되고 연동 방법을 참고해도 돼요. |
| `python/booth_db.py` | 파이썬 게임 연동 모듈 (자세 따라하기). 표준 라이브러리만 써서 설치할 것 없음. |
| `database.rules.json` | Firebase 보안 규칙 (콘솔에 붙여넣기) |
| `CONTRIBUTING.md` | 게임 DB 연동 가이드 (새 게임 추가, REST 직접 연동, 테스트) |
| `vendor/` | Firebase 라이브러리 사본. 인터넷 CDN이 막혀도 동작하도록 같이 둡니다. |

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
3. Realtime Database의 **규칙** 탭 → 내용을 모두 지우고 `database.rules.json` 내용을 붙여넣기 → **게시**
   - "규칙이 공개로 설정됨" 경고가 뜨는데, 축제용으로는 정상이에요. (아래 '보안 참고' 확인)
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
| 가위바위보 부스 폰 | `index.html#/booth/rps` | 부스 관리자 비밀번호 한 번 입력하면 그 폰은 기억해요. |
| 전광판 (TV/프로젝터) | `index.html#/board` | F11로 전체 화면 |
| 본부 노트북 | `index.html#/admin` | 현황, 순위, 수정, 설정, 백업 |
| 자세 따라하기 | 파이썬 게임 (아래 4-2) | |
| 홀짝, 탄막 피하기 | HTML 게임 (아래 4-1) | |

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
- 연결 테스트: `python booth_db.py <databaseURL> 10305`

### 4-3. 그 밖의 도구 (스크래치, 엔트리, 마이크로비트 등)

직접 연동이 어려우면 `config.js`에서 그 게임의 `input`을 `"manual"`로 바꾸고 부스 폰으로 점수를 입력하세요.
자동 연동 게임도 프로그램이 멈추면 부스 폰의 '비상시 수동 입력'으로 계속 진행할 수 있어요.

## 문제 해결

| 증상 | 확인할 것 |
|---|---|
| "시작하지 못했어요" | `config.js`의 `databaseURL`, 인터넷 연결, 규칙을 게시했는지 |
| "DB 보안 규칙이 막았어요" | `database.rules.json`을 규칙 탭에 붙여넣고 **게시**했는지 |
| 화면 위 "연결 끊김" | 와이파이. 학교 와이파이가 막히면 휴대폰 핫스팟을 쓰세요. 끊긴 동안 부스 입력은 저장되지 않아요. |
| 학번 확인이 안 됨 | 설정의 학번 자릿수, '입장 등록한 학번만' 옵션, 명단 옵션 |
| 학생이 '진행 중'으로 멈춤 | 관리자 → 학생 조회 → 시도 취소 |

## 보안 참고

- 이 규칙은 **주소를 아는 사람은 누구나 읽고 쓸 수 있는** 구조예요. 하루짜리 학교 축제용으로 단순하게 만든 것이라, 비밀번호는 화면 잠금 정도의 역할만 합니다.
- 그래서 저장소, 주소를 학생들에게 공유하지 마세요. 키오스크 노트북은 전체 화면으로 두세요.
- 축제가 끝나면 관리자 → 데이터 → **전체 백업 받기** 후, 규칙 탭에서 `".read": false`, `".write": false`로 바꿔 잠가 두세요.

## 데이터 구조 (참고)

```
settings/          행사 이름, 학번 규칙, 최대 점수, 비밀번호(해시)
roster/{학번}      이름
players/{학번}     { at: 입장 시각, by: 기기, name: 이름 }   ← 이름은 입구에서 처음 등록할 때 한 번만 받음
scores/{게임}/{학번} { score, at, by, status?: "playing" }
log/{자동 키}      활동 기록
```
# festa2026_core
