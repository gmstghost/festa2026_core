/* 관리자 탭: 현황 */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games;
var esc = App.esc, fmtNum = App.fmtNum, $ = App.$, manualGames = App.manualGames, joinKo = App.joinKo;

App.adminTabs.dash = function (ctx) {
  var st = ctx.st, table = ctx.table, logList = ctx.logList, logRow = ctx.logRow;

  function shellDash() { return '<div id="dash-live"></div>'; }
  function liveDash() {
    var rows = table();
    var entered = Object.keys(st.players).length;
    var plays = 0, playing = 0;
    rows.forEach(function (r) { plays += r.played; playing += r.playing; });
    var active = rows.filter(function (r) { return r.played > 0; });
    var avg = active.length ? Math.round(active.reduce(function (a, r) { return a + r.total; }, 0) / active.length) : 0;
    var best = active.length ? active[0] : null;
    var warns = [];
    if (C.mode === 'demo') warns.push('데모 모드예요. 이 브라우저에만 저장돼요. 축제 때는 config.js에 Firebase 설정을 넣으세요.');
    if (C.settings.adminPin === C.DEFAULT_PIN_HASH || C.settings.staffPin === C.DEFAULT_PIN_HASH) warns.push('비밀번호가 처음 값(0000)이에요. 설정 탭에서 바꾸세요.');
    var noMax = manualGames().filter(function (g) { return !(Number(C.settings.maxScore[g.id]) > 0); }).map(function (g) { return g.name; });
    if (noMax.length) warns.push(joinKo(noMax) + '의 최대 점수가 없어요. 설정 탭에서 정해 두면 점수 입력 오타(85 → 855)를 막을 수 있어요.');
    var gstats = GAMES.map(function (g) {
      var gs = st.scores[g.id] || {}, n = 0, sum = 0, max = null, pl = 0;
      Object.keys(gs).forEach(function (sid) {
        var x = gs[sid] || {};
        if (x.status === 'playing') { pl++; return; }
        n++; sum += Number(x.score) || 0; max = max == null ? Number(x.score) : Math.max(max, Number(x.score));
      });
      var pct = entered ? Math.min(100, Math.round(n / entered * 100)) : 0;
      return '<div class="gstat" style="--c:' + g.color + '"><div class="gname"><span class="dot"></span>' + esc(g.name) + '<small>' + (g.input === 'manual' ? '수동 입력' : '자동 연동') + '</small></div>' +
        '<div class="bar" title="입장 인원 대비 ' + pct + '%"><i style="width:' + pct + '%"></i></div>' +
        '<div class="gnums num"><span>참여 <b>' + n + '</b>명</span><span>평균 <b>' + (n ? Math.round(sum / n) : 0) + '</b></span><span>최고 <b>' + (max == null ? '-' : max) + '</b></span>' + (pl ? '<span>진행 중 <b>' + pl + '</b></span>' : '') + '</div></div>';
    }).join('');
    var feed = logList().slice(0, 14).map(function (e) {
      var r = logRow(e);
      return '<li><time class="num">' + r.time + '</time><span class="typ">' + esc(r.type) + '</span><span>' + (r.sid ? '<b class="num">' + esc(r.sid) + '</b> ' : '') + (r.game ? '<span class="dot" style="--c:' + r.gcolor + '"></span>' + esc(r.game) + ' ' : '') + esc(r.detail) + (r.by ? ' <span class="hint">(' + esc(r.by) + ')</span>' : '') + '</span></li>';
    }).join('');
    $('#dash-live').innerHTML =
      warns.map(function (w) { return '<p class="warn">' + esc(w) + '</p>'; }).join('') +
      '<div class="kpis">' +
        '<div class="kpi"><span>입장 인원</span><strong class="num">' + fmtNum(entered) + '</strong></div>' +
        '<div class="kpi"><span>게임 플레이</span><strong class="num">' + fmtNum(plays) + '</strong><small>점수 저장된 횟수</small></div>' +
        '<div class="kpi"><span>진행 중</span><strong class="num">' + fmtNum(playing) + '</strong><small>시작하고 아직 점수 없음</small></div>' +
        '<div class="kpi"><span>평균 총점</span><strong class="num">' + fmtNum(avg) + '</strong><small>1게임 이상 참여자</small></div>' +
        '<div class="kpi"><span>현재 1위</span><strong class="num">' + (best ? fmtNum(best.total) : '-') + '</strong><small>' + (best ? esc((best.name ? best.name + ' ' : '') + best.sid) : '기록 없음') + '</small></div>' +
      '</div>' +
      '<section class="adm-sec"><h2>게임별 현황</h2><div class="gstats">' + gstats + '</div></section>' +
      '<section class="adm-sec"><h2>최근 활동</h2><div class="panel">' + (feed ? '<ul class="feed">' + feed + '</ul>' : '<p class="note-empty">아직 활동이 없어요. 키오스크에서 첫 입장을 받으면 여기에 보여요.</p>') + '</div></section>';
  }

  return { shell: shellDash, live: liveDash };
};
})();
