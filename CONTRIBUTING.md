# 게임 DB 연동 가이드 (CONTRIBUTING)

축제 부스 게임을 중앙 DB(Firebase Realtime Database)에 연결하는 방법입니다.
게임을 새로 만들거나, 이미 만든 게임에 점수 저장 기능을 넣는 사람이 읽으면 됩니다.

- HTML/JS 게임 → [1. HTML/JS 게임](#1-htmljs-게임-booth-sdkjs)
- 파이썬 게임 → [2. 파이썬 게임](#2-파이썬-게임-pythonbooth_dbpy)
- 그 밖의 언어/엔진 (Unity, Godot, C#, C++, Node 등) → [3. 직접 연동 (REST API)](#3-직접-연동-rest-api)
- 연동이 어려운 도구 (스크래치, 엔트리, 마이크로비트 등) → [4. 수동 입력](#4-연동이-어려울-때-수동-입력)

---

## 0. 먼저 알아둘 규칙

연동 방법과 상관없이 모든 게임이 같은 규칙을 지켜야 합니다. 라이브러리(`booth-sdk.js`, `booth_db.py`)를 쓰면 자동으로 지켜지고, 직접 연동하면 아래를 직접 구현해야 합니다.

| 규칙 | 내용 |
|---|---|
| 게임 id | `config.js`의 `games`에 있는 id만 사용 (`laser`, `pose`, `oddeven`, `bullet`, `rps`) |
| 로그인 | DB는 로그인한 계정만 읽고 쓸 수 있음. 게임 기기는 **부스 계정**을 씀 (계정 정보는 운영 담당에게 받기, 저장소에 올리지 않기) |
| 학번 | 숫자만, 기본 5자리 (예: `10305`). 자릿수는 DB `settings/idMin`, `settings/idMax`를 따름 |
| 입장 확인 | `settings/requireEntry`가 `true`(기본)면 `players/{학번}`이 있는 학생만 참여 가능 |
| 1인 1회 | 학번당 게임마다 한 번. `scores/{게임}/{학번}`이 이미 있으면 참여 불가 |
| 시도 차감 | **게임을 시작하는 순간** `status: "playing"` 기록을 먼저 만든다 (중간에 그만두고 다시 하기 방지) |
| 동시 저장 | 두 기기가 같은 학번을 동시에 저장해도 한쪽만 성공해야 함 → 트랜잭션(조건부 쓰기) 필수 |
| 점수 | 0 이상의 **정수** (소수는 반올림). 총점 = 모든 게임 점수 합 |

### 게임 한 판의 흐름

```
학번 입력
  └─ ① 확인(check)   : 형식 / 입장 등록 / 이미 참여했는지 확인. 저장은 안 함
       └─ ② 시작(start) : scores/{게임}/{학번} = { score:0, status:"playing", at, by }  ← 시도 차감
            └─ 게임 진행
                 ├─ ③ 끝(submit)  : 같은 자리를 { score, at, by, startedAt } 로 덮어씀
                 └─ ③' 오류(release): 게임이 비정상 종료되면 "playing" 기록을 지워 재도전 허용
```

### 새 게임을 추가할 때

1. `config.js`의 `games`에 한 줄 추가합니다. id는 **영어 소문자/숫자/밑줄**만, 축제 시작 후에는 바꾸지 마세요.
   ```js
   { id: "darts", name: "다트", input: "auto" },   // 게임이 직접 저장하면 "auto", 부스 폰으로 입력하면 "manual"
   ```
2. 바뀐 `config.js`를 모든 기기(키오스크, 전광판, 관리자, 부스 폰, GitHub Pages)에 반영합니다. 전광판과 순위는 이 목록에 있는 게임만 합산합니다.
3. README의 '게임별 연동 상태' 표에 추가합니다.
4. 아래 방법 중 하나로 연동한 뒤 [5. 테스트](#5-연동-테스트-체크리스트)를 합니다.

---

## 1. HTML/JS 게임 (`booth-sdk.js`)

`config.js`, `booth-sdk.js`, `vendor/` 폴더를 게임 HTML과 같은 폴더에 둡니다.
`BoothSDK.init()`을 처음 부르면 로그인 화면이 뜹니다. 게임 기기에서 부스 계정으로 한 번 로그인하면 그 브라우저에 기억돼요.

```html
<script src="config.js"></script>
<script src="booth-sdk.js"></script>
<script>
  BoothSDK.init({ game: "bullet", by: "탄막 피하기 노트북" });   // 게임 id, 기기 이름(기록용, 생략 가능)

  async function onStartButton() {
    const player = await BoothSDK.askStudentId();  // 학번 입력 화면 → ①확인 → ②시도 차감까지 처리
    if (!player) return;                          // 닫기를 누르면 null
    startGame(player.sid, player.name);
  }

  function onGameOver(score) {
    BoothSDK.submitScore(score);                  // ③ 저장. 끊겨 있으면 이 기기에 보관했다가 자동 재전송
  }

  function onGameCrash() {
    BoothSDK.releaseAttempt();                    // ③' 시도 되돌리기
  }
</script>
```

| 함수 | 반환 | 설명 |
|---|---|---|
| `BoothSDK.init({ game, by })` | Promise | 로그인(처음 한 번) + DB 연결. 없는 게임 id면 오류 |
| `BoothSDK.askStudentId({ title, claim })` | `{ sid, name }` 또는 `null` | 터치 키패드 화면. `claim: false`면 확인만 하고 시도 차감 안 함 |
| `BoothSDK.submitScore(score)` | `{ ok, score }` / `{ ok:false, code, msg }` | 점수 저장 + 화면 알림 (`{ toast:false }`로 끌 수 있음) |
| `BoothSDK.releaseAttempt()` | `{ ok }` | 진행 중 시도 취소 |
| `BoothSDK.check(sid)` | `{ ok, code, msg }` | 참여 가능 여부만 확인 |

완성된 예시: [game-example.html](game-example.html) (홀짝)

---

## 2. 파이썬 게임 (`python/booth_db.py`)

표준 라이브러리만 써서 설치할 것이 없습니다. `booth_db.py`를 게임 폴더에 복사하세요.

### 기본 사용

```python
from booth_db import BoothDB, BoothDBError

DB_URL = "..."   # config.js 의 databaseURL
db = BoothDB(DB_URL, game="laser", device="레이저총 노트북")
# 로그인: 환경변수 BOOTH_API_KEY, BOOTH_USER, BOOTH_PASSWORD 를 읽어요.
#        또는 BoothDB(..., api_key="...", user="booth", password="...")

r = db.check("10305")                 # ① 확인
if not r["ok"]:
    print(r["msg"])                   # 화면에 보여줄 안내 문구
else:
    s = db.start(r["sid"])            # ② 시도 차감
    if s["ok"]:
        score = play_game()
        db.submit_async(r["sid"], score, claim_at=s["at"])   # ③ 뒤에서 저장 (실패 시 파일에 보관)
        # 게임 오류로 끝났다면: db.release(r["sid"], s["at"])
```

- `submit()`은 저장이 끝날 때까지 기다리고, `submit_async()`는 화면이 멈추지 않게 뒤에서 저장합니다.
- 못 보낸 점수는 `booth_pending_{게임}.json`에 남고, `db.flush_pending()`을 부르면 다시 보냅니다.
- 모든 함수는 네트워크 문제일 때 `BoothDBError`를 던집니다. `msg`는 학생에게 그대로 보여줘도 되는 문장입니다.

### OpenCV 게임

`cv2.waitKey` 기반 게임은 `StudentIdInput`이 키 입력(숫자, Backspace, Enter)과 안내 문구를 처리합니다. 적용 예시는 [README.md](README.md)의 '4-2. 파이썬 게임'을 보세요.

### 연결 테스트

```
set BOOTH_API_KEY=config.js의apiKey
set BOOTH_USER=booth
set BOOTH_PASSWORD=부스계정비밀번호
python booth_db.py <databaseURL> 10305 laser
```

---

## 3. 직접 연동 (REST API)

Unity, Godot, C++, Node 등 라이브러리가 없는 환경에서는 Firebase REST API로 HTTP 요청을 직접 보냅니다.
`booth_db.py`가 바로 이 방식이니, 막히면 그 코드를 참고하세요.

### 로그인 (ID 토큰 받기)

DB는 로그인한 계정만 받아 주므로, 먼저 부스 계정으로 로그인해서 **ID 토큰**을 받고 모든 DB 요청 주소 끝에 `?auth={ID 토큰}`을 붙입니다.

로그인 아이디(예: `booth`)는 Firebase에서는 **`아이디@{loginDomain}`** 이메일입니다. `loginDomain`은 `config.js`에 있고 지금 값은 `card2026-festa.app`이라서, `booth` → `booth@card2026-festa.app`으로 보내면 됩니다.

```
POST https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={apiKey}
본문(JSON): {"email":"booth@card2026-festa.app","password":"...","returnSecureToken":true}

→ 응답: { "idToken": "...", "refreshToken": "...", "expiresIn": "3600" }
```

- `apiKey`는 `config.js`에 있습니다.
- ID 토큰은 **1시간** 뒤 만료됩니다. 만료 전에(또는 DB가 `401`을 주면) 새로 받으세요.
  ```
  POST https://securetoken.googleapis.com/v1/token?key={apiKey}
  본문(form): grant_type=refresh_token&refresh_token={refreshToken}
  → 응답: { "id_token": "...", "refresh_token": "...", "expires_in": "3600" }
  ```
  그냥 아이디/비밀번호로 다시 로그인해도 됩니다.
- 아이디·비밀번호를 코드에 직접 쓰지 말고 설정 파일이나 환경변수에서 읽으세요. 그 파일은 저장소에 올리지 마세요(`.gitignore`).
- API 키를 웹사이트 주소로 제한해 두었다면 로그인 요청에 `Referer: {허용한 주소}` 헤더를 붙여야 합니다.

### 주소 규칙

```
{databaseURL}/{경로}.json?auth={ID 토큰}
예) https://card2026-festa-default-rtdb.asia-southeast1.firebasedatabase.app/scores/laser/10305.json?auth=eyJhbGci...
```

`databaseURL`은 `config.js`에 있습니다. 끝에 `.json`과 `?auth=`를 꼭 붙이세요. 아래 예시에서는 `?auth=`를 생략해서 적었습니다.
토큰 없이 보내거나 계정 권한 밖의 일을 하면 `401 Permission denied`가 옵니다.

### 데이터 구조

| 경로 | 값 | 게임이 하는 일 |
|---|---|---|
| `settings` | `{ idMin, idMax, requireEntry, useRoster, maxScore: { 게임id: 숫자 } }` | 읽기 (없는 값은 기본값: 5, 5, true, false) |
| `roster/{학번}` | `"이름"` | 읽기 (명단을 쓸 때만) |
| `players/{학번}` | `{ at, by, name }` | 읽기 (입장 확인, 이름) |
| `scores/{게임}/{학번}` | `{ score, at, by, status?, startedAt? }` | 읽기 + 조건부 쓰기 |
| `log` | `{ t, type, by, sid, game, score? }` | 추가(POST) |

- `at`, `t`: 밀리초 단위 Unix 시간 (예: `1766112000000`)
- `by`: 기기 이름 문자열 (예: `"레이저총 노트북"`)
- 보안 규칙상 `scores/{게임}/{학번}`은 `score`(0 이상 숫자)와 `at`이 반드시 있어야 저장되고, 위 표에 없는 필드는 거부됩니다.
- 부스 계정은 **비어 있는 자리**나 **`status: "playing"`인 자리**에만 점수를 쓸 수 있습니다. 끝난 점수를 바꾸는 건 관리자 계정만 됩니다.
- `log`는 추가(POST)만 됩니다. 읽기는 관리자 계정만 할 수 있어요.

### ① 확인 (저장 안 함)

```
GET settings.json                 → 학번 자릿수, requireEntry 확인
GET scores/{게임}/{학번}.json      → null 이 아니면 "이미 참여했어요"
GET players/{학번}.json            → requireEntry 가 true 인데 null 이면 "입장 등록 먼저"
```

### ② 시작 = 조건부 쓰기 (트랜잭션)

다른 기기와 동시에 써도 한쪽만 성공하도록 **ETag**를 씁니다.

```
1) GET scores/{게임}/{학번}.json
   요청 헤더: X-Firebase-ETag: true
   → 응답 헤더 ETag 값을 기억. 본문이 null 이 아니면 중단(이미 참여)

2) PUT scores/{게임}/{학번}.json
   요청 헤더: if-match: {1)에서 받은 ETag}
   본문: {"score":0,"status":"playing","at":1766112000000,"by":"레이저총 노트북"}

   200 → 성공. 보낸 at 값을 기억 (③에서 필요)
   412 → 그 사이 누가 먼저 씀 → 1)부터 다시 (몇 번까지만)
```

### ③ 점수 저장

②와 같은 방식(GET + ETag → PUT if-match)인데, 현재 값이 아래 조건일 때만 씁니다.

- 현재 값이 `status == "playing"` 이고 `at == ②에서 기억한 at` → 내 시도가 맞으므로 덮어쓰기
- 그 외(관리자가 취소했거나 다른 점수가 있음) → 쓰지 말고 "이미 점수가 저장됨" 안내

```json
{"score": 87, "at": 1766112060000, "by": "레이저총 노트북", "startedAt": 1766112000000}
```

### ③' 시도 취소

현재 값이 내 `playing` 기록(같은 `at`)일 때만 `DELETE` (헤더 `if-match: {ETag}`).

### 기록 남기기 (선택, 권장)

관리자 → 기록 화면에 보이게 하려면 시작/저장/취소 때 하나씩 추가합니다. 실패해도 무시해도 됩니다.

```
POST log.json
{"t":1766112060000,"type":"score","by":"레이저총 노트북","sid":"10305","game":"laser","score":87}
```

`type`: `start`(시작), `score`(저장), `release`(취소)

### curl로 해보기

```bash
URL="https://...firebasedatabase.app"   # config.js 의 databaseURL
KEY="AIza..."                            # config.js 의 apiKey
DOMAIN="card2026-festa.app"              # config.js 의 loginDomain

# 로그인 → ID 토큰
TOKEN=$(curl -s -X POST -H "Content-Type: application/json" \
  -d "{\"email\":\"$BOOTH_USER@$DOMAIN\",\"password\":\"$BOOTH_PASSWORD\",\"returnSecureToken\":true}" \
  "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$KEY" | sed -nE 's/.*"idToken": *"([^"]+)".*/\1/p')

curl -s -D - -H "X-Firebase-ETag: true" "$URL/scores/laser/10305.json?auth=$TOKEN"      # ETag 확인
curl -s -X PUT -H "if-match: <ETag>" \
  -d '{"score":0,"status":"playing","at":1766112000000,"by":"테스트"}' \
  "$URL/scores/laser/10305.json?auth=$TOKEN"
```

테스트로 만든 기록은 관리자 → 학생 조회에서 지우세요.

### Unity (C#) 예시

```csharp
using System.Collections;
using UnityEngine;
using UnityEngine.Networking;

public class BoothDB : MonoBehaviour
{
    const string DB = "https://...firebasedatabase.app";  // config.js 의 databaseURL
    const string API_KEY = "AIza...";                      // config.js 의 apiKey
    const string LOGIN_DOMAIN = "card2026-festa.app";      // config.js 의 loginDomain
    const string GAME = "laser";
    const string DEVICE = "레이저총 노트북";
    public string UserId = "booth", Password;   // 부스 계정: 인스펙터나 설정 파일에서 넣기 (코드/저장소에 쓰지 않기)

    public long ClaimAt;   // 시작할 때 저장한 at
    string idToken; float tokenUntil;

    [System.Serializable] class LoginBody { public string email, password; public bool returnSecureToken = true; }
    [System.Serializable] class LoginRes { public string idToken; public string expiresIn; }

    static long Now() => System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    string Path(string sid) => $"{DB}/scores/{GAME}/{sid}.json?auth={idToken}";

    // 로그인: 토큰이 없거나 만료 5분 전이면 새로 받기
    IEnumerator EnsureToken()
    {
        if (idToken != null && Time.realtimeSinceStartup < tokenUntil) yield break;
        string body = JsonUtility.ToJson(new LoginBody { email = $"{UserId}@{LOGIN_DOMAIN}", password = Password });
        var req = new UnityWebRequest($"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={API_KEY}", "POST");
        req.uploadHandler = new UploadHandlerRaw(System.Text.Encoding.UTF8.GetBytes(body));
        req.downloadHandler = new DownloadHandlerBuffer();
        req.SetRequestHeader("Content-Type", "application/json");
        yield return req.SendWebRequest();
        if (req.result != UnityWebRequest.Result.Success) { idToken = null; yield break; }
        var res = JsonUtility.FromJson<LoginRes>(req.downloadHandler.text);
        idToken = res.idToken;
        tokenUntil = Time.realtimeSinceStartup + int.Parse(res.expiresIn) - 300;
    }

    // ② 시작: done(true) 면 게임 시작
    public IEnumerator Claim(string sid, System.Action<bool, string> done)
    {
        yield return EnsureToken();
        if (idToken == null) { done(false, "로그인 실패 (계정 확인)"); yield break; }
        for (int i = 0; i < 5; i++)
        {
            var get = UnityWebRequest.Get(Path(sid));
            get.SetRequestHeader("X-Firebase-ETag", "true");
            yield return get.SendWebRequest();
            if (get.result != UnityWebRequest.Result.Success) { done(false, "DB 연결 실패"); yield break; }
            if (get.downloadHandler.text != "null") { done(false, "이미 참여한 학번이에요. (1인 1회)"); yield break; }

            long at = Now();
            string body = $"{{\"score\":0,\"status\":\"playing\",\"at\":{at},\"by\":\"{DEVICE}\"}}";
            var put = UnityWebRequest.Put(Path(sid), System.Text.Encoding.UTF8.GetBytes(body));
            put.SetRequestHeader("Content-Type", "application/json");
            put.SetRequestHeader("if-match", get.GetResponseHeader("ETag"));
            yield return put.SendWebRequest();

            if (put.responseCode == 200) { ClaimAt = at; done(true, "확인됐어요!"); yield break; }
            if (put.responseCode != 412) { done(false, "저장 실패 " + put.responseCode); yield break; }
            yield return new WaitForSeconds(0.15f);   // 412: 다른 기기가 먼저 씀 → 다시
        }
        done(false, "다시 시도하세요");
    }
}
```

③ 점수 저장도 같은 패턴으로, GET 본문을 `JsonUtility`로 읽어 `status == "playing" && at == ClaimAt`일 때만 PUT 하면 됩니다.
그 전에 ①(`settings`, `players/{학번}`)도 꼭 확인하세요.

### 직접 연동 시 꼭 지킬 것

- [ ] 모든 DB 요청에 `?auth={ID 토큰}`. 토큰은 1시간마다 새로 받기
- [ ] 계정 아이디·비밀번호를 코드나 저장소에 넣지 않기
- [ ] 점수 쓰기는 **반드시 `if-match`(ETag)** 로. 그냥 PUT 하면 1인 1회 규칙이 깨질 수 있어요.
- [ ] 시작할 때 `playing` 기록을 먼저 만들고, 끝날 때 **같은 `at`인지 확인**한 뒤 덮어쓰기
- [ ] 점수는 정수, 0 이상
- [ ] `settings`, `roster`, `players`는 **읽기만**. 다른 경로는 쓰지 않기
- [ ] 인터넷이 끊겨 저장에 실패하면 점수를 파일에 보관했다가 다시 보내기 (학생 점수가 사라지지 않게)
- [ ] 게임이 비정상 종료되면 시도 취소(③') 하기. 못 했으면 관리자 → 학생 조회 → '시도 취소'

---

## 4. 연동이 어려울 때: 수동 입력

스크래치, 엔트리, 마이크로비트처럼 HTTP 요청을 보내기 어려운 도구는 `config.js`에서 그 게임을 `input: "manual"`로 두고, 부스 관리자가 휴대폰(`index.html#/booth/{게임id}`)으로 점수를 입력하세요.
자동 연동 게임도 프로그램이 멈추면 같은 화면의 '비상시 수동 입력'으로 계속할 수 있습니다.

---

## 5. 연동 테스트 체크리스트

실제 DB에 기록이 남으니, 테스트 후 관리자 → 학생 조회(또는 데이터 → 전체 초기화)에서 지우세요.

- [ ] 게임 기기가 부스 계정으로 로그인되는지 (로그인 정보 없이 실행하면 "로그인을 요구해요"로 막히는지)
- [ ] 키오스크(`index.html#/kiosk`)에서 테스트 학번 입장 등록
- [ ] 게임에서 그 학번으로 시작 → 관리자 → 학생 조회에서 '진행 중'으로 보이는지
- [ ] 게임 끝 → 점수가 보이고 전광판(`#/board`) 총점에 반영되는지
- [ ] 같은 학번으로 다시 시작 → "이미 참여" 로 막히는지
- [ ] 입장 등록 안 한 학번 → "입장 등록 먼저" 로 막히는지
- [ ] 자릿수가 틀린 학번, 문자 → 막히는지
- [ ] 게임 중 와이파이를 끄고 끝내기 → 다시 연결된 뒤 점수가 올라가는지
- [ ] 관리자 → 기록에 시작/점수 기록이 남는지

문제가 생기면 [README.md](README.md)의 '문제 해결' 표를 보세요.
