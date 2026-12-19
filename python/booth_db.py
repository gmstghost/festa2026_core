"""
booth_db.py — 축제 부스 DB 연동 (파이썬 게임용)

- 표준 라이브러리만 사용합니다. (pip 설치 필요 없음)
- Firebase Realtime Database 의 REST API 로 중앙제어 프로그램(index.html)과 같은 DB를 씁니다.
- 학번 확인, 1인 1회(중복 방지), 점수 저장, 인터넷이 끊겼을 때 재전송까지 처리합니다.

가장 간단한 사용법:

    from booth_db import BoothDB
    db = BoothDB("https://xxxx-default-rtdb.asia-southeast1.firebasedatabase.app", game="pose")

    r = db.check("10305")          # 참여 가능한지 확인 (저장 안 함)
    if r["ok"]:
        s = db.start("10305")      # 시도 1회 차감 (게임 시작)
        ...게임...
        db.submit("10305", 87, claim_at=s["at"])   # 점수 저장

OpenCV(cv2) 게임이라면 StudentIdInput 을 쓰면 키 입력/화면 문구까지 처리됩니다. README.md 참고.
"""

import json
import os
import threading
import time
import urllib.error
import urllib.request

DEFAULT_SETTINGS = {
    "idMin": 5,
    "idMax": 5,
    "requireEntry": True,
    "useRoster": False,
}


class BoothDBError(Exception):
    pass


class BoothDB:
    def __init__(self, database_url, game, device=None, timeout=8, pending_file=None):
        """
        database_url : config.js 의 databaseURL 과 같은 주소
        game         : config.js 의 games 에 있는 id (예: "pose")
        device       : 기록에 남을 기기 이름 (예: "자세 따라하기 노트북")
        """
        if not database_url or not database_url.startswith("http"):
            raise BoothDBError("database_url 이 비어 있거나 잘못됐어요. config.js 의 databaseURL 을 넣으세요.")
        self.base = database_url.rstrip("/")
        self.game = game
        self.device = device or ("게임:" + game)
        self.timeout = timeout
        self.pending_file = pending_file or os.path.join(os.path.dirname(os.path.abspath(__file__)), f"booth_pending_{game}.json")
        self._settings = None
        self._settings_time = 0
        self._lock = threading.Lock()

    # ------------------------------------------------------------------ HTTP
    def _url(self, path):
        path = path.strip("/")
        return f"{self.base}/{path}.json" if path else f"{self.base}/.json"

    def _req(self, method, path, body=None, headers=None):
        data = None if body is None else json.dumps(body, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(self._url(path), data=data, method=method)
        if data is not None:
            req.add_header("Content-Type", "application/json; charset=utf-8")
        for k, v in (headers or {}).items():
            req.add_header(k, v)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                text = r.read().decode("utf-8") or "null"
                return r.status, r.headers.get("ETag"), json.loads(text)
        except urllib.error.HTTPError as e:
            text = e.read().decode("utf-8", errors="ignore")
            etag = e.headers.get("ETag") if e.headers else None
            if e.code in (401, 403):
                raise BoothDBError("DB 보안 규칙이 막았어요. README 의 보안 규칙을 Firebase 콘솔에 붙여넣었는지 확인하세요.")
            try:
                return e.code, etag, json.loads(text)
            except ValueError:
                return e.code, etag, text
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            raise BoothDBError(f"DB 연결 실패: 인터넷 연결을 확인하세요. ({e})")

    def get(self, path):
        code, _, body = self._req("GET", path)
        if code != 200:
            raise BoothDBError(f"읽기 실패 ({code}): {body}")
        return body

    def _txn(self, path, fn, retries=6):
        """fn(현재값) -> 새 값 / None(삭제) / ABORT(취소). 다른 기기와 동시에 써도 한쪽만 성공."""
        for _ in range(retries):
            code, etag, cur = self._req("GET", path, headers={"X-Firebase-ETag": "true"})
            if code != 200:
                raise BoothDBError(f"읽기 실패 ({code}): {cur}")
            new = fn(cur)
            if new is ABORT:
                return False, cur
            if new is None:
                code, _, body = self._req("DELETE", path, headers={"if-match": etag})
            else:
                code, _, body = self._req("PUT", path, new, headers={"if-match": etag})
            if code == 200:
                return True, new
            if code == 412:      # 그 사이 다른 기기가 바꿈 → 다시 시도
                time.sleep(0.15)
                continue
            raise BoothDBError(f"저장 실패 ({code}): {body}")
        raise BoothDBError("동시에 저장하는 기기가 많아 실패했어요. 다시 시도하세요.")

    def _log(self, type_, **data):
        entry = {"t": self.now(), "type": type_, "by": self.device}
        entry.update({k: v for k, v in data.items() if v is not None})
        try:
            self._req("POST", "log", entry)
        except BoothDBError:
            pass

    @staticmethod
    def now():
        return int(time.time() * 1000)

    # ------------------------------------------------------------- 설정, 학번
    def settings(self, max_age=30):
        if self._settings is None or time.time() - self._settings_time > max_age:
            s = dict(DEFAULT_SETTINGS)
            s.update(self.get("settings") or {})
            s["idMin"] = max(1, int(s.get("idMin") or 5))
            s["idMax"] = max(s["idMin"], int(s.get("idMax") or s["idMin"]))
            self._settings, self._settings_time = s, time.time()
        return self._settings

    def name_of(self, sid, player=None):
        """명단(roster)의 이름, 없으면 입구에서 처음 등록할 때 받은 이름(players/{학번}/name)."""
        v = self.get(f"roster/{sid}")
        if isinstance(v, dict):
            v = v.get("name")
        if not v:
            p = player if player is not None else self.get(f"players/{sid}")
            if isinstance(p, dict):
                v = p.get("name")
        return str(v) if v else ""

    def validate(self, sid):
        sid = str(sid or "").strip()
        s = self.settings()
        if not sid:
            return {"ok": False, "code": "empty", "msg": "학번을 입력하세요."}
        if not sid.isdigit():
            return {"ok": False, "code": "format", "msg": "학번은 숫자만 입력할 수 있어요."}
        if not (s["idMin"] <= len(sid) <= s["idMax"]):
            want = f'{s["idMin"]}자리' if s["idMin"] == s["idMax"] else f'{s["idMin"]}~{s["idMax"]}자리'
            return {"ok": False, "code": "length", "msg": f"학번은 {want} 숫자예요."}
        name = self.name_of(sid) if s.get("useRoster") else ""
        if s.get("useRoster") and not name:
            return {"ok": False, "code": "roster", "msg": "명단에 없는 학번이에요."}
        return {"ok": True, "sid": sid, "name": name}

    # ------------------------------------------------------------ 게임 흐름
    def check(self, sid):
        """참여 가능 여부만 확인 (저장하지 않음)."""
        v = self.validate(sid)
        if not v["ok"]:
            return v
        sid = v["sid"]
        existing = self.get(f"scores/{self.game}/{sid}")
        if existing:
            if existing.get("status") == "playing":
                return dict(v, ok=False, code="already", msg="이미 게임을 시작한 학번이에요. (1인 1회)", existing=existing)
            return dict(v, ok=False, code="already", msg=f'이미 참여했어요. 받은 점수: {existing.get("score")}점 (1인 1회)', existing=existing)
        if self.settings().get("requireEntry") and not self.get(f"players/{sid}"):
            return dict(v, ok=False, code="not_entered", msg="입장 등록이 안 된 학번이에요. 입구 키오스크에서 먼저 등록해 주세요.")
        if not v["name"]:
            v["name"] = self.name_of(sid)
        return v

    def start(self, sid):
        """시도 1회 차감. 게임을 시작하는 순간 호출하세요."""
        at = self.now()
        rec = {"score": 0, "status": "playing", "at": at, "by": self.device}
        ok, cur = self._txn(f"scores/{self.game}/{sid}", lambda c: ABORT if c else rec)
        if not ok:
            return {"ok": False, "code": "already", "msg": "이미 참여한 학번이에요. (1인 1회)", "existing": cur}
        self._log("start", sid=sid, game=self.game)
        return {"ok": True, "at": at}

    def submit(self, sid, score, claim_at=None):
        """점수 저장. 새 기록이거나, start() 로 잡아둔 같은 시도만 채울 수 있어요."""
        score = int(round(float(score)))
        if score < 0:
            raise BoothDBError("점수는 0 이상이어야 해요.")
        at = self.now()
        rec = {"score": score, "at": at, "by": self.device}

        def fn(cur):
            if not cur:
                return rec
            if claim_at and cur.get("status") == "playing" and cur.get("at") == claim_at:
                return dict(rec, startedAt=claim_at)
            return ABORT

        ok, cur = self._txn(f"scores/{self.game}/{sid}", fn)
        if not ok:
            return {"ok": False, "code": "already", "msg": "이미 점수가 저장된 학번이에요. (1인 1회)", "existing": cur}
        self._log("score", sid=sid, game=self.game, score=score)
        return {"ok": True, "score": score, "at": at}

    def release(self, sid, claim_at):
        """게임 오류로 끝내지 못한 시도 되돌리기."""
        ok, _ = self._txn(f"scores/{self.game}/{sid}",
                          lambda c: None if (c and c.get("status") == "playing" and c.get("at") == claim_at) else ABORT)
        if ok:
            self._log("release", sid=sid, game=self.game)
        return {"ok": ok}

    # ------------------------------------------- 끊겼을 때 보관 후 재전송
    def _load_pending(self):
        try:
            with open(self.pending_file, encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            return []

    def _save_pending(self, items):
        try:
            if items:
                with open(self.pending_file, "w", encoding="utf-8") as f:
                    json.dump(items, f, ensure_ascii=False)
            elif os.path.exists(self.pending_file):
                os.remove(self.pending_file)
        except OSError:
            pass

    def submit_async(self, sid, score, claim_at=None, callback=None):
        """게임 화면이 멈추지 않도록 뒤에서 저장. 실패하면 파일에 보관했다가 flush_pending() 때 다시 보냄.
        callback(result_dict) 는 다른 스레드에서 불립니다."""
        item = {"sid": str(sid), "score": score, "claim_at": claim_at, "t": time.time()}
        with self._lock:
            items = self._load_pending()
            items.append(item)
            self._save_pending(items)

        def run():
            result = None
            for attempt in range(3):
                try:
                    result = self.submit(item["sid"], item["score"], item["claim_at"])
                    break
                except BoothDBError as e:
                    result = {"ok": False, "code": "pending", "msg": f"아직 못 보냈어요. 나중에 다시 보냅니다. ({e})"}
                    time.sleep(1.5 * (attempt + 1))
            if result and result.get("code") != "pending":
                with self._lock:
                    self._save_pending([x for x in self._load_pending() if not (x["sid"] == item["sid"] and x["t"] == item["t"])])
            if callback:
                callback(result)

        threading.Thread(target=run, daemon=True).start()

    def flush_pending(self):
        """보관된 점수를 다시 보냅니다. 반환: 보낸 개수"""
        sent = 0
        with self._lock:
            items = self._load_pending()
            left = []
            for item in items:
                try:
                    self.submit(item["sid"], item["score"], item.get("claim_at"))
                    sent += 1
                except BoothDBError:
                    left.append(item)
            self._save_pending(left)
        return sent


class _Abort:
    pass


ABORT = _Abort()


class StudentIdInput:
    """
    OpenCV(cv2.waitKey) 게임용 학번 입력 도우미.
      - 숫자키: 학번 입력 / Backspace: 지우기 / Enter: 확인
      - 확인되면 자동으로 시도 1회를 차감하고 ready 가 True 가 됩니다.
      - 화면에는 .display 와 .message 를 그려주세요.
    """

    def __init__(self, db: BoothDB):
        self.db = db
        self.reset()

    def reset(self, message="학번을 입력하고 Enter 를 누르세요"):
        self.buf = ""
        self.state = "typing"      # typing / checking / ready / playing / saving / saved / error
        self.message = message
        self.sid = None
        self.name = ""
        self.claim_at = None

    @property
    def ready(self):
        return self.state == "ready"

    @property
    def display(self):
        return self.buf if self.state in ("typing", "checking", "error") else (self.sid or "")

    def handle_key(self, key):
        """키를 처리했으면 True. (게임의 handle_key 맨 앞에서 호출)"""
        if key is None or key < 0 or key == 255:
            return False
        if ord("0") <= key <= ord("9"):
            if self.state in ("error", "saved"):
                self.reset()
            if self.state == "typing" and len(self.buf) < 12:
                self.buf += chr(key)
                self.message = "Enter 를 누르면 확인해요"
            return self.state in ("typing",)
        if key in (8, 127):
            if self.state in ("typing", "error"):
                self.state = "typing"
                self.buf = self.buf[:-1]
                return True
            return False
        if key in (13, 10):
            if self.state in ("typing", "error") and self.buf:
                self.state = "checking"
                self.message = "확인하고 있어요…"
                threading.Thread(target=self._check, args=(self.buf,), daemon=True).start()
                return True
            return False
        return False

    def _check(self, sid):
        try:
            self.db.flush_pending()
            r = self.db.check(sid)
            if not r["ok"]:
                self.state, self.message = "error", r["msg"]
                return
            s = self.db.start(r["sid"])
            if not s["ok"]:
                self.state, self.message = "error", s["msg"]
                return
            self.sid, self.name, self.claim_at = r["sid"], r.get("name", ""), s["at"]
            self.state = "ready"
            self.message = f'{self.name + "님, " if self.name else ""}확인됐어요! SPACE 를 눌러 시작'
        except BoothDBError as e:
            self.state, self.message = "error", str(e)

    def mark_playing(self):
        """게임을 시작할 때 호출."""
        if self.state == "ready":
            self.state = "playing"

    def submit(self, score):
        """게임이 끝났을 때 호출. 뒤에서 저장하고 message 를 바꿉니다."""
        if not self.sid:
            return
        self.state = "saving"
        self.message = f"{int(round(score))}점 저장 중…"

        def done(r):
            if r and r.get("ok"):
                self.state, self.message = "saved", f'{self.sid} {r["score"]}점 저장 완료! 다음 사람 학번을 입력하세요'
            else:
                self.state, self.message = "saved", (r or {}).get("msg", "저장 실패")
            self.buf = ""

        self.db.submit_async(self.sid, score, self.claim_at, callback=done)

    def cancel(self):
        """게임 오류로 시도를 되돌릴 때."""
        if self.sid and self.claim_at:
            try:
                self.db.release(self.sid, self.claim_at)
            except BoothDBError:
                pass
        self.reset()


if __name__ == "__main__":
    import sys

    if len(sys.argv) < 3:
        print("사용법: python booth_db.py <databaseURL> <학번> [게임id]")
        sys.exit(1)
    db = BoothDB(sys.argv[1], game=sys.argv[3] if len(sys.argv) > 3 else "pose", device="연결 테스트")
    print("설정:", db.settings())
    print("확인:", db.check(sys.argv[2]))
