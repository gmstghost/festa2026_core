/* 입장 키오스크 (#/kiosk) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games, app = App.root;
var esc = App.esc, fmtTime = App.fmtTime, fmtNum = App.fmtNum, $ = App.$, idRuleText = App.idRuleText, later = App.later;
var setTheme = App.setTheme, go = App.go, askPin = App.askPin, mountConn = App.mountConn, keypadHTML = App.keypadHTML, keyFromEvent = App.keyFromEvent;

function viewKiosk() {
  setTheme('blue', 'kiosk');
  var buf = '', busy = false, showing = false, timer = null, naming = null, nameTimer = null;
  app.innerHTML =
    '<div class="kiosk">' +
      '<header class="k-top"><span class="k-brand">' + esc(C.settings.title) + '</span><span class="k-tools"><span class="conn"></span><button type="button" class="k-exit" data-act="exit">관리</button></span></header>' +
      '<main class="k-main">' +
        '<section class="k-left">' +
          '<div class="k-entry">' +
            '<h1 class="k-h1">학번을 입력하세요</h1>' +
            '<p class="k-sub">입장 등록도, 내 점수 확인도 여기서 해요. 처음이면 이름도 받아요.</p>' +
            '<div class="k-display" aria-label="입력한 학번"></div>' +
            '<p class="k-msg" role="status" aria-live="polite"></p>' +
          '</div>' +
          '<div class="k-namestep" hidden>' +
            '<h1 class="k-h1">이름을 입력하세요</h1>' +
            '<p class="k-sub">처음 한 번만 입력해요. 학번 <span class="k-name-sid num"></span>의 이름이 순위표에 나와요.</p>' +
            '<form class="k-name-form" autocomplete="off" novalidate>' +
              '<input class="k-name-in" name="name" maxlength="20" placeholder="예: 김하늘" aria-label="이름" autocomplete="off" spellcheck="false">' +
              '<div class="k-name-act"><button type="button" class="btn ghost" data-act="name-back">이전</button><button type="submit" class="btn yellow">입장 등록</button></div>' +
            '</form>' +
            '<p class="k-msg k-name-msg" role="status" aria-live="polite"></p>' +
          '</div>' +
          '<div class="k-result" hidden></div>' +
        '</section>' +
        '<section class="k-pad keypad" aria-label="숫자 키패드">' + keypadHTML('입장') + '</section>' +
      '</main>' +
    '</div>';
  mountConn();
  var disp = $('.k-display'), msg = $('.k-entry .k-msg'), entry = $('.k-entry'), result = $('.k-result');
  var nameStep = $('.k-namestep'), nameForm = $('.k-name-form'), nameIn = $('.k-name-in'), nameMsg = $('.k-name-msg'), padBox = $('.k-pad');

  function renderDisplay() {
    var s = C.settings;
    if (s.idMin === s.idMax) {
      var html = '';
      for (var i = 0; i < s.idMax; i++) html += '<div class="k-box num' + (i === buf.length ? ' cur' : '') + '">' + esc(buf[i] || '') + '</div>';
      disp.innerHTML = html;
    } else {
      disp.innerHTML = '<div class="k-free num' + (buf ? '' : ' empty') + '">' + (buf ? esc(buf) : '학번 ' + idRuleText()) + '</div>';
    }
  }
  function setMsg(t, kind) { msg.textContent = t || ''; msg.className = 'k-msg' + (kind ? ' ' + kind : ''); }
  function setNameMsg(t, kind) { nameMsg.textContent = t || ''; nameMsg.className = 'k-msg k-name-msg' + (kind ? ' ' + kind : ''); }
  function reset() {
    clearInterval(timer); timer = null;
    clearTimeout(nameTimer); nameTimer = null;
    showing = false; buf = ''; naming = null;
    result.hidden = true; result.innerHTML = '';
    nameStep.hidden = true; nameIn.value = ''; setNameMsg('');
    padBox.hidden = false;
    entry.hidden = false;
    setMsg(''); renderDisplay();
  }
  /* 처음 등록하는 학번: 이름 받기 (60초 동안 입력이 없으면 처음으로) */
  function bumpNameTimer() {
    clearTimeout(nameTimer);
    nameTimer = setTimeout(function () { if (naming && !busy) reset(); }, 60000);
  }
  function showNameStep(sid) {
    naming = sid;
    entry.hidden = true; padBox.hidden = true; result.hidden = true;
    $('.k-name-sid', nameStep).textContent = sid;
    nameIn.value = ''; setNameMsg('');
    nameStep.hidden = false;
    nameIn.focus();
    bumpNameTimer();
  }
  function submitName() {
    if (busy || !naming) return;
    var vn = C.validateName(nameIn.value);
    if (!vn.ok) { setNameMsg(vn.msg, 'err'); nameIn.focus(); return; }
    busy = true; setNameMsg('등록하고 있어요…');
    C.register(naming, '입구 키오스크', vn.name).then(function (r) {
      if (!r.ok) { setNameMsg(r.msg, 'err'); return; }
      return finish(r);
    }).catch(function (e) { setNameMsg(C.friendlyError(e), 'err'); }).then(function () { busy = false; });
  }
  function shake() { disp.classList.remove('shake'); void disp.offsetWidth; disp.classList.add('shake'); }

  function press(k) {
    if (busy || naming) return;
    if (showing) { reset(); if (k === 'go' || k === 'del' || k === 'esc') return; }
    if (k === 'esc') { buf = ''; setMsg(''); renderDisplay(); return; }
    if (k === 'del') { buf = buf.slice(0, -1); setMsg(''); renderDisplay(); return; }
    if (k === 'go') return submit();
    if (buf.length >= C.settings.idMax) { shake(); return; }
    buf += k; setMsg(''); renderDisplay();
  }
  function submit() {
    var v = C.validateId(buf);
    if (!v.ok) { setMsg(v.msg, 'err'); shake(); return; }
    busy = true; setMsg('확인하고 있어요…');
    C.lookupPlayer(buf).then(function (p) {
      if (!p.ok) { setMsg(p.msg, 'err'); shake(); return; }
      if (p.needName) { setMsg(''); showNameStep(p.sid); return; }
      return C.register(p.sid, '입구 키오스크').then(function (r) {
        if (!r.ok) { setMsg(r.msg, 'err'); shake(); return; }
        return finish(r);
      });
    }).catch(function (e) { setMsg(C.friendlyError(e), 'err'); }).then(function () { busy = false; });
  }
  function finish(r) {
    return Promise.all(GAMES.map(function (g) { return C.db.get('scores/' + g.id + '/' + r.sid); })).then(function (arr) {
      showResult(r, arr);
    });
  }
  function showResult(r, arr) {
    clearTimeout(nameTimer); nameTimer = null; naming = null;
    nameStep.hidden = true; padBox.hidden = false;
    if (document.activeElement === nameIn) nameIn.blur();
    var total = 0, played = 0;
    var stamps = GAMES.map(function (g, i) {
      var rec = arr[i], cls = 'todo', inner = '아직';
      if (rec && rec.status === 'playing') { cls = 'playing'; inner = '진행 중'; }
      else if (rec) { cls = 'done' + (r.isNew ? '' : ' fresh'); inner = fmtNum(rec.score); total += Number(rec.score) || 0; played++; }
      return '<li class="stamp ' + cls + '" style="--c:' + g.color + ';--i:' + i + '"><span class="stamp-ring num">' + inner + '</span><span class="stamp-name">' + esc(g.name) + '</span></li>';
    }).join('');
    var name = r.name || '';
    result.innerHTML =
      '<div class="kcard ticket ' + (r.isNew ? 'new' : 'again') + '">' +
        '<div class="kcard-head"><div>' +
          '<h2 class="kcard-h">' + (r.isNew ? '입장 완료! 즐거운 시간 보내세요' : '이미 입장한 학번이에요' + (r.at ? ' (' + fmtTime(r.at).slice(0, 5) + ' 입장)' : '')) + '</h2>' +
          '<p class="kcard-who"><strong class="num">' + esc(name || r.sid) + '</strong>' + (name ? '<span class="num">' + esc(r.sid) + '</span>' : '') + '</p>' +
        '</div><div class="kcard-total"><span>총점</span><strong class="num">' + fmtNum(total) + '</strong></div></div>' +
        '<ol class="stamps" style="--n:' + GAMES.length + '" aria-label="게임별 점수">' + stamps + '</ol>' +
        '<div class="kcard-foot"><span>' + played + ' / ' + GAMES.length + '개 게임 완료. 게임마다 한 번씩만 할 수 있어요.</span><button type="button" class="btn" data-act="again">처음으로 <span class="cd num">10</span></button></div>' +
      '</div>';
    entry.hidden = true; result.hidden = false; showing = true;
    var left = 10;
    timer = setInterval(function () {
      left--;
      var cd = $('.cd', result); if (cd) cd.textContent = left;
      if (left <= 0) reset();
    }, 1000);
  }

  $('.k-pad').addEventListener('click', function (e) { var b = e.target.closest('[data-key]'); if (b) press(b.dataset.key); });
  result.addEventListener('click', function (e) { if (e.target.closest('[data-act=again]')) reset(); });
  nameForm.addEventListener('submit', function (e) { e.preventDefault(); submitName(); });
  nameIn.addEventListener('input', function () { setNameMsg(''); bumpNameTimer(); });
  $('[data-act=name-back]').addEventListener('click', function () { if (!busy) reset(); });
  function onKey(e) { var k = keyFromEvent(e); if (!k) return; e.preventDefault(); press(k); }
  document.addEventListener('keydown', onKey);
  later(function () { document.removeEventListener('keydown', onKey); clearInterval(timer); clearTimeout(nameTimer); });
  later(C.onSettings(function () { if (!showing) renderDisplay(); $('.k-brand').textContent = C.settings.title; }));
  $('[data-act=exit]').addEventListener('click', function () {
    askPin('키오스크를 나가려면 비밀번호를 입력하세요', [C.settings.staffPin, C.settings.adminPin]).then(function (h) {
      if (!h) return;
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
      go('#/');
    });
  });
  renderDisplay();
}

App.viewKiosk = viewKiosk;
})();
