/* 총점 전광판 (#/board) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games, app = App.root;
var esc = App.esc, fmtNum = App.fmtNum, $ = App.$, throttle = App.throttle, later = App.later, setTheme = App.setTheme;
/* 상품 등급: 높은 점수 순 */
var PRIZES = ((window.BOOTH_CONFIG || {}).prizes || []).slice().sort(function (a, b) { return b.min - a.min; });
var PRIZE_SHOW = 8; // 등급마다 이름을 몇 명까지 보여줄지 (나머지는 '외 N명')
/* 4개 게임을 모두 끝낸 학생만 상품 대상 */
function allDone(r) { return r.played >= GAMES.length; }
/* 총점에 해당하는 등급 번호 (PRIZES 안의 위치, 없으면 -1). 숫자가 작을수록 높은 등급 */
function tierOf(total) {
  for (var i = 0; i < PRIZES.length; i++) if (total >= PRIZES[i].min) return i;
  return -1;
}

function viewBoard() {
  setTheme('blue', 'board');
  var st = { players: {}, scores: {} }, prev = {}, snap = null, done = null, party = App.celebrator();
  app.innerHTML =
    '<div class="board">' +
      '<header class="bd-head"><div><h1 class="bd-title">' + esc(C.settings.title) + '</h1></div>' +
      '<div class="bd-stats"><div><strong class="num" id="bd-in">0</strong><span>명 입장</span></div><div><strong class="num" id="bd-plays">0</strong><span>판 플레이</span></div></div></header>' +
      '<div class="bd-body"><ol class="bd-rows" id="bd-rows" aria-label="상위 10명"></ol><aside class="bd-side"><h2>상품 받을 사람</h2><ul class="bd-prize" id="bd-prize"></ul></aside></div>' +
      '<a class="bd-exit" href="#/">나가기</a>' +
    '</div>';
  var render = throttle(function () {
    var rows = C.buildTable(st.players, st.scores).filter(function (r) { return r.played > 0; });
    var plays = rows.reduce(function (a, r) { return a + r.played; }, 0);
    $('#bd-in').textContent = fmtNum(Object.keys(st.players).length);
    $('#bd-plays').textContent = fmtNum(plays);
    $('.bd-title').textContent = C.settings.title;
    var top = rows.slice(0, 10);
    $('#bd-rows').innerHTML = top.length ? top.map(function (r, i) {
      var bump = prev[r.sid] !== undefined && prev[r.sid] !== r.total;
      var name = r.name;
      return '<li class="bd-row' + (r.rank === 1 ? ' first' : '') + (r.rank <= 3 ? ' top' : '') + (bump ? ' bump' : '') + '"><span class="bd-rank num">' + r.rank + '</span>' +
        '<span class="bd-who">' + (name ? '<span class="bd-name">' + esc(name) + '</span><span class="bd-sid num">' + esc(r.sid) + '</span>' : '<span class="bd-name num">' + esc(r.sid) + '</span>') + '</span>' +
        '<span class="bd-dots" aria-label="' + r.played + '개 게임 완료">' + GAMES.map(function (g) { var x = r.scores[g.id]; return '<i class="bd-dot' + (x && x.status !== 'playing' ? ' on' : '') + '" style="--c:' + g.color + '"></i>'; }).join('') + '</span>' +
        '<span class="bd-total num">' + fmtNum(r.total) + '</span></li>';
    }).join('') : '<li class="bd-empty">아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!</li>';
    prev = {};
    rows.forEach(function (r) { prev[r.sid] = r.total; });
    var groups = PRIZES.map(function () { return []; });
    rows.forEach(function (r) { var t = allDone(r) ? tierOf(r.total) : -1; if (t >= 0) groups[t].push(r); });
    /* 최근에 기록을 낸 학생부터 */
    groups.forEach(function (g) { g.sort(function (a, b) { return b.lastAt - a.lastAt; }); });
    $('#bd-prize').innerHTML = PRIZES.map(function (p, i) {
      var list = groups[i], more = list.length - PRIZE_SHOW;
      return '<li style="--c:' + esc(p.color || '#FFD83A') + '">' +
        '<div class="pz-head"><span class="pz-name">' + esc(p.name) + '</span><span class="pz-count num">' + fmtNum(list.length) + '명</span></div>' +
        '<div class="pz-who">' + (list.length ? list.slice(0, PRIZE_SHOW).map(function (r) {
          return '<span class="pz-chip">' + (r.name ? esc(r.name) + '<b class="num">' + esc(r.sid) + '</b>' : '<b class="num">' + esc(r.sid) + '</b>') + '</span>';
        }).join('') + (more > 0 ? '<span class="pz-more">외 ' + fmtNum(more) + '명</span>' : '') : '<span class="pz-none">아직 없어요</span>') + '</div></li>';
    }).join('');
  });
  later(C.db.on('players', function (v) { st.players = v || {}; render(); }));
  later(C.db.on('scores', function (v) {
    st.scores = v || {};
    var next = App.scoreSnap(st.scores), ch = App.scoreChanges(snap, next);
    snap = next;
    /* done: 4개 게임을 다 끝낸 적이 있는 학생 (한 번 들어가면 빠지지 않음 → 효과는 학생당 한 번) */
    var rows = C.buildTable(st.players, st.scores), by = {}, first = !done, had = {};
    done = done || {};
    Object.keys(done).forEach(function (k) { had[k] = true; });
    rows.forEach(function (r) { by[r.sid] = r; if (allDone(r)) done[r.sid] = true; });
    if (ch.length) {
      var up = {};
      ch.forEach(function (c) {
        var g = GAMES.filter(function (x) { return x.id === c.gid; })[0], r = by[c.sid];
        if (!g) return;
        party.push({ sid: c.sid, name: C.nameOf(c.sid, st.players[c.sid]), score: c.score, game: g.name, color: g.color,
          sub: r ? '총점 ' + fmtNum(r.total) + '점 · ' + r.rank + '위' : '' });
        /* 4개 게임을 막 다 끝냈을 때 한 번만 총점으로 등급을 매겨 축하 효과 */
        if (!r || up[c.sid] || first || had[c.sid] || !done[c.sid]) return;
        up[c.sid] = true;
        var t = tierOf(r.total);
        if (t < 0) return;
        var p = PRIZES[t];
        party.push({ prize: true, sid: c.sid, name: C.nameOf(c.sid, st.players[c.sid]), color: p.color || '#FFD83A',
          game: '상품 등급 달성!', title: p.name, sub: '총점 ' + fmtNum(r.total) + '점' });
      });
    }
    render();
  }));
  later(C.onSettings(render));
}

App.viewBoard = viewBoard;
})();
