/* 총점 전광판 (#/board) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games, app = App.root;
var esc = App.esc, fmtNum = App.fmtNum, $ = App.$, throttle = App.throttle, later = App.later, setTheme = App.setTheme;

function viewBoard() {
  setTheme('blue', 'board');
  var st = { players: {}, scores: {} }, prev = {}, snap = null, party = App.celebrator();
  app.innerHTML =
    '<div class="board">' +
      '<header class="bd-head"><div><h1 class="bd-title">' + esc(C.settings.title) + '</h1></div>' +
      '<div class="bd-stats"><div><strong class="num" id="bd-in">0</strong><span>명 입장</span></div><div><strong class="num" id="bd-plays">0</strong><span>판 플레이</span></div></div></header>' +
      '<div class="bd-body"><ol class="bd-rows" id="bd-rows" aria-label="상위 10명"></ol><aside class="bd-side"><h2>게임별 최고 점수</h2><ul class="bd-best" id="bd-best"></ul></aside></div>' +
      '<a class="bd-exit" href="#/">나가기</a>' +
    '</div>';
  var render = throttle(function () {
    var rows = C.buildTable(st.players, st.scores).filter(function (r) { return r.played > 0; });
    var names = {};
    rows.forEach(function (r) { names[r.sid] = r.name; });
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
    $('#bd-best').innerHTML = GAMES.map(function (g) {
      var gs = st.scores[g.id] || {}, best = null;
      Object.keys(gs).forEach(function (sid) {
        var x = gs[sid];
        if (!x || x.status === 'playing') return;
        if (!best || x.score > best.score || (x.score === best.score && (x.at || 0) < (best.at || 0))) best = { sid: sid, score: x.score, at: x.at };
      });
      var who = best ? (names[best.sid] || C.nameOf(best.sid, st.players[best.sid]) || best.sid) : '';
      return '<li style="--c:' + g.color + '"><div class="gn">' + esc(g.name) + '</div><div class="bs"><strong class="num">' + (best ? fmtNum(best.score) : '-') + '</strong><span>' + esc(who) + '</span></div></li>';
    }).join('');
  });
  later(C.db.on('players', function (v) { st.players = v || {}; render(); }));
  later(C.db.on('scores', function (v) {
    st.scores = v || {};
    var next = App.scoreSnap(st.scores), ch = App.scoreChanges(snap, next);
    snap = next;
    if (ch.length) {
      var rows = C.buildTable(st.players, st.scores), by = {};
      rows.forEach(function (r) { by[r.sid] = r; });
      ch.forEach(function (c) {
        var g = GAMES.filter(function (x) { return x.id === c.gid; })[0], r = by[c.sid];
        if (!g) return;
        party.push({ sid: c.sid, name: C.nameOf(c.sid, st.players[c.sid]), score: c.score, game: g.name, color: g.color,
          sub: r ? '총점 ' + fmtNum(r.total) + '점 · ' + r.rank + '위' : '' });
      });
    }
    render();
  }));
  later(C.onSettings(render));
}

App.viewBoard = viewBoard;
})();
