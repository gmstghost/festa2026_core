/* 부스 선택 (#/booth), 점수 입력 (#/booth/{게임 id}) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games, app = App.root;
var esc = App.esc, fmtTime = App.fmtTime, fmtNum = App.fmtNum, $ = App.$, $$ = App.$$, ls = App.ls;
var idRuleText = App.idRuleText, nav = App.nav, later = App.later, setTheme = App.setTheme, go = App.go, toast = App.toast;
var modal = App.modal, mountConn = App.mountConn, keypadHTML = App.keypadHTML, keyFromEvent = App.keyFromEvent, requireStaff = App.requireStaff;

function viewBoothPicker() {
  setTheme('blue', 'booth');
  function item(g) {
    return '<a class="pk-item" href="#/booth/' + g.id + '" style="--c:' + g.color + '"><span class="pk-name">' + esc(g.name) + '</span><span class="pk-tag">' + (g.input === 'manual' ? '점수 직접 입력' : '비상시 수동 입력') + '</span></a>';
  }
  var manual = GAMES.filter(function (g) { return g.input === 'manual'; });
  var auto = GAMES.filter(function (g) { return g.input !== 'manual'; });
  app.innerHTML =
    '<div class="picker">' +
      '<header class="topbar"><a class="back" href="#/">‹ 처음</a><span class="conn"></span></header>' +
      '<h1 class="pk-title">어느 부스인가요?</h1>' +
      '<div class="pk-list">' + manual.map(item).join('') + '</div>' +
      (auto.length ? '<p class="pk-group">자동 연동 게임. 게임 프로그램이 멈췄을 때만 쓰세요.</p><div class="pk-list">' + auto.map(item).join('') + '</div>' : '') +
    '</div>';
  mountConn();
}

function viewBooth(gid) {
  var g = C.game(gid);
  if (!g) { go('#/booth'); return; }
  setTheme('blue', 'booth');
  var seq = nav.seq;
  app.innerHTML = '<div class="center"><div class="spinner"></div></div>';
  requireStaff().then(function (ok) {
    if (seq !== nav.seq) return;
    if (!ok) { go('#/'); return; }
    renderBooth(g);
  });
}

function renderBooth(g) {
  var gid = g.id;
  var st = { stage: 'sid', sid: '', score: '', checked: null, busy: false };
  var recentKey = 'booth_recent_' + gid;
  app.innerHTML =
    '<div class="booth" style="--c:' + g.color + '">' +
      '<header class="topbar"><a class="back" href="#/booth">‹ 부스 선택</a><span class="conn"></span></header>' +
      '<h1 class="b-title"><span class="chip"></span>' + esc(g.name) + '</h1>' +
      (g.input === 'auto' ? '<p class="b-warn">자동 연동 게임이에요. 게임 프로그램이 멈췄을 때만 여기서 입력하세요.</p>' : '') +
      '<div class="b-fields">' +
        '<button type="button" class="field" data-field="sid"><span class="lbl">학번</span><span class="val num"></span><span class="max"></span></button>' +
        '<p class="b-status" role="status" aria-live="polite"></p>' +
        '<button type="button" class="field" data-field="score" disabled><span class="lbl">점수</span><span class="val num"></span><span class="max"></span></button>' +
      '</div>' +
      '<div class="keypad b-pad" aria-label="숫자 키패드">' + keypadHTML('확인') + '</div>' +
      '<section class="recent"><h2>이 기기에서 최근 입력</h2><ul></ul></section>' +
    '</div>';
  mountConn();
  var fSid = $('[data-field=sid]'), fScore = $('[data-field=score]'), status = $('.b-status'), goKey = $('.b-pad [data-key=go]');

  function maxScore() { var m = Number(C.settings.maxScore[gid]); return m > 0 ? m : 0; }
  function render() {
    var sv = $('.val', fSid), cv = $('.val', fScore);
    sv.textContent = st.sid || '학번 ' + idRuleText();
    sv.className = 'val num' + (st.sid ? '' : ' ph');
    $('.max', fSid).textContent = st.checked && st.checked.ok && st.checked.name ? st.checked.name : '';
    cv.textContent = st.score || (st.stage === 'score' ? '점수 입력' : '학번 확인 후 입력');
    cv.className = 'val num' + (st.score ? '' : ' ph');
    $('.max', fScore).textContent = maxScore() ? '최대 ' + maxScore() : '';
    fSid.classList.toggle('active', st.stage === 'sid');
    fScore.classList.toggle('active', st.stage === 'score');
    fScore.disabled = st.stage !== 'score';
    goKey.textContent = st.stage === 'sid' ? '확인' : '저장';
    $$('.b-pad .key').forEach(function (k) { k.disabled = st.busy; });
  }
  function setStatus(t, kind) { status.textContent = t || ''; status.className = 'b-status' + (kind ? ' ' + kind : ''); }
  function resetAll(keepStatus) {
    st.stage = 'sid'; st.sid = ''; st.score = ''; st.checked = null;
    if (!keepStatus) setStatus('');
    render();
  }

  function press(k) {
    if (st.busy) return;
    if (k === 'esc') { resetAll(); return; }
    if (st.stage === 'sid') {
      if (st.checked && !st.checked.ok && k !== 'go' && k !== 'del') { st.sid = ''; st.checked = null; setStatus(''); }
      if (k === 'del') { st.sid = st.sid.slice(0, -1); st.checked = null; setStatus(''); }
      else if (k === 'go') return checkSid();
      else if (st.sid.length < C.settings.idMax) st.sid += k;
      render();
    } else {
      if (k === 'del') st.score = st.score.slice(0, -1);
      else if (k === 'go') return save();
      else if (st.score.length < 6) st.score = (st.score === '0' ? '' : st.score) + k;
      render();
    }
  }
  function checkSid() {
    st.busy = true; render(); setStatus('확인하고 있어요…');
    C.checkForGame(gid, st.sid).then(function (r) {
      st.checked = r;
      if (r.ok) {
        st.stage = 'score';
        setStatus((r.name ? r.name + ', ' : '') + '참여할 수 있어요. 게임이 끝나면 점수를 입력하세요.', 'ok');
      } else {
        var extra = r.existing && r.existing.at ? ' (' + fmtTime(r.existing.at).slice(0, 5) + ')' : '';
        setStatus(r.msg + extra, 'err');
      }
    }).catch(function (e) { setStatus(C.friendlyError(e), 'err'); })
      .then(function () { st.busy = false; render(); });
  }
  function save() {
    if (st.score === '') { setStatus('점수를 입력하세요.', 'err'); return; }
    try { C.requireOnline(); } catch (e) { setStatus(e.message, 'err'); return; }
    var sid = st.sid, name = st.checked && st.checked.name;
    st.busy = true; render(); setStatus('저장하고 있어요…');
    C.submit(gid, sid, Number(st.score), { checkMax: true, by: C.deviceName() || ('부스:' + g.name) }).then(function (r) {
      if (!r.ok) { setStatus(r.msg, 'err'); return; }
      var list = ls(recentKey) || [];
      list.unshift({ sid: sid, name: name || '', score: r.score, at: r.at });
      ls(recentKey, list.slice(0, 20));
      toast(sid + (name ? ' ' + name : '') + ', ' + r.score + '점 저장했어요.');
      resetAll(true);
      setStatus('저장했어요. 다음 학번을 입력하세요.', 'ok');
      renderRecent();
    }).catch(function (e) { setStatus(C.friendlyError(e), 'err'); })
      .then(function () { st.busy = false; render(); });
  }
  function renderRecent() {
    var list = ls(recentKey) || [];
    var ul = $('.recent ul');
    if (!list.length) { ul.innerHTML = '<li class="empty">아직 입력한 점수가 없어요.</li>'; return; }
    var now = C.now();
    ul.innerHTML = list.slice(0, 10).map(function (x, i) {
      var canUndo = now - x.at < 10 * 60 * 1000 && !x.undone;
      return '<li><span class="who num">' + esc(x.sid) + (x.name ? '<small>' + esc(x.name) + '</small>' : '') + '<small>' + fmtTime(x.at).slice(0, 5) + '</small></span>' +
        '<span class="sc num">' + (x.undone ? '취소됨' : fmtNum(x.score)) + '</span>' +
        (canUndo ? '<button type="button" class="btn ghost small" data-undo="' + i + '">되돌리기</button>' : '<span></span>') + '</li>';
    }).join('');
  }
  $('.recent').addEventListener('click', function (e) {
    var b = e.target.closest('[data-undo]');
    if (!b) return;
    var list = ls(recentKey) || [], x = list[Number(b.dataset.undo)];
    if (!x) return;
    modal({ title: '입력을 되돌릴까요?', body: esc(x.sid + (x.name ? ' ' + x.name : '') + '의 ' + g.name + ' 점수 ' + x.score + '점을 지워요. 지우면 이 학생은 다시 참여할 수 있어요.'), confirm: '되돌리기', danger: true }).then(function (ok) {
      if (!ok) return;
      C.undo(gid, x.sid, x.at, C.deviceName() || ('부스:' + g.name)).then(function (r) {
        if (!r.ok) { toast(r.msg, 'err', 4500); return; }
        x.undone = true; ls(recentKey, list); renderRecent(); toast('되돌렸어요.');
      }).catch(function (e) { toast(C.friendlyError(e), 'err'); });
    });
  });
  $('.b-pad').addEventListener('click', function (e) { var b = e.target.closest('[data-key]'); if (b) press(b.dataset.key); });
  fSid.addEventListener('click', function () { if (st.stage === 'score' && !st.busy) { st.stage = 'sid'; st.score = ''; st.checked = null; setStatus(''); render(); } });
  function onKey(e) { var k = keyFromEvent(e); if (!k) return; e.preventDefault(); press(k); }
  document.addEventListener('keydown', onKey);
  later(function () { document.removeEventListener('keydown', onKey); });
  var tick = setInterval(renderRecent, 30000);
  later(function () { clearInterval(tick); });
  render(); renderRecent();
}

App.viewBoothPicker = viewBoothPicker;
App.viewBooth = viewBooth;
})();
