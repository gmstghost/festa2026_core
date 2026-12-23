/* 게임별 전광판 (#/games) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games, app = App.root;
var esc = App.esc, fmtNum = App.fmtNum, $ = App.$, throttle = App.throttle, later = App.later, setTheme = App.setTheme;

function viewGameBoard() {
  setTheme('blue', 'games');
  var TOP = 10, st = { players: {}, scores: {} }, prev = null, ready = {}, snap = null, party = App.celebrator();
  app.innerHTML =
    '<div class="gboard">' +
      '<header class="bd-head"><div><h1 class="bd-title"></h1></div></header>' +
      '<div class="gb-cols" id="gb-cols" style="--n:' + GAMES.length + '"></div>' +
      '<a class="bd-exit" href="#/">나가기</a>' +
    '</div>';
  /* 점수 높은 순. 동점이면 먼저 끝낸 학생이 위 (총점 전광판과 같은 규칙) */
  function ranking(gid) {
    var gs = st.scores[gid] || {};
    return Object.keys(gs).filter(function (sid) { return gs[sid] && gs[sid].status !== 'playing'; }).map(function (sid) {
      return { sid: sid, name: C.nameOf(sid, st.players[sid]), score: Number(gs[sid].score) || 0, at: gs[sid].at || Infinity };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.at !== b.at) return a.at - b.at;
      return a.sid < b.sid ? -1 : 1;
    }).map(function (r, i, rows) {
      /* 동점이면 같은 순위 (1, 1, 3 ...) */
      r.rank = i > 0 && r.score === rows[i - 1].score ? rows[i - 1].rank : i + 1;
      return r;
    });
  }
  var render = throttle(function () {
    if (!$('#gb-cols')) return;
    $('.bd-title').textContent = C.settings.title;
    if (!ready.players || !ready.scores) return;
    var seen = {};
    $('#gb-cols').innerHTML = GAMES.map(function (g) {
      var rows = ranking(g.id);
      rows.forEach(function (r) { seen[g.id + '/' + r.sid] = r.score; });
      return '<section class="gb-col" style="--c:' + g.color + '"><header><h2>' + esc(g.name) + '</h2><span class="gb-count num">' + fmtNum(rows.length) + '명 완료</span></header>' +
        '<ol class="gb-rows" aria-label="' + esc(g.name) + ' 상위 ' + TOP + '명">' + (rows.length ? rows.slice(0, TOP).map(function (r, i) {
          var bump = prev && prev[g.id + '/' + r.sid] !== r.score;
          return '<li class="gb-row' + (r.rank === 1 ? ' first' : '') + (r.rank <= 3 ? ' top' : '') + (bump ? ' bump' : '') + '"><span class="gb-rank num">' + r.rank + '</span>' +
            '<span class="gb-who">' + (r.name ? '<span class="gb-name">' + esc(r.name) + '</span><span class="gb-sid num">' + esc(r.sid) + '</span>' : '<span class="gb-name num">' + esc(r.sid) + '</span>') + '</span>' +
            '<span class="gb-score num">' + fmtNum(r.score) + '</span></li>';
        }).join('') : '<li class="gb-empty">아직 기록이 없어요</li>') + '</ol></section>';
    }).join('');
    prev = seen;
  });
  later(C.db.on('players', function (v) { st.players = v || {}; ready.players = true; render(); }));
  later(C.db.on('scores', function (v) {
    st.scores = v || {}; ready.scores = true;
    var next = App.scoreSnap(st.scores), ch = App.scoreChanges(snap, next);
    snap = next;
    ch.forEach(function (c) {
      var g = GAMES.filter(function (x) { return x.id === c.gid; })[0];
      if (!g) return;
      var r = ranking(c.gid).filter(function (x) { return x.sid === c.sid; })[0];
      party.push({ sid: c.sid, name: C.nameOf(c.sid, st.players[c.sid]), score: c.score, game: g.name, color: g.color,
        sub: r ? g.name + ' ' + r.rank + '위' : '' });
    });
    render();
  }));
  later(C.onSettings(render));
  render();
}

App.viewGameBoard = viewGameBoard;
})();
