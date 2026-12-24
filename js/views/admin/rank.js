/* 관리자 탭: 순위 */
(function () {
'use strict';
var App = window.BoothApp, GAMES = App.games;
var esc = App.esc, fmtNum = App.fmtNum, $ = App.$, go = App.go;

App.adminTabs.rank = function (ctx) {
  var st = ctx.st, main = ctx.main, live = ctx.live, table = ctx.table, downloadCsv = ctx.downloadCsv;

  function shellRank() {
    return '<div class="toolbar"><input class="in" id="rank-q" type="search" placeholder="학번이나 이름 찾기" aria-label="학번이나 이름 찾기" value="' + esc(st.q) + '">' +
      '<label class="chk"><input type="checkbox" id="rank-all"' + (st.onlyAll ? ' checked' : '') + '> 모든 게임을 마친 학생만</label>' +
      '<span style="flex:1"></span><button type="button" class="btn primary" data-act="csv">순위표 CSV 받기</button></div>' +
      '<p class="hint" style="margin:0 0 10px">총점 = 모든 게임 점수의 합. 동점이면 마지막 게임을 가장 최근에 끝낸 학생이 위예요. 줄을 누르면 학생 조회로 가요.</p>' +
      '<div id="rank-live"></div>';
  }
  function bindRank() {
    $('#rank-q').addEventListener('input', function (e) { st.q = e.target.value.trim(); live(); });
    $('#rank-all').addEventListener('change', function (e) { st.onlyAll = e.target.checked; live(); });
    $('[data-act=csv]', main).addEventListener('click', downloadCsv);
  }
  function liveRank() {
    var rows = table().filter(function (r) { return r.played > 0 || r.playing > 0; });
    if (st.onlyAll) rows = rows.filter(function (r) { return r.played === GAMES.length; });
    if (st.q) rows = rows.filter(function (r) { return r.sid.indexOf(st.q) >= 0 || (r.name && r.name.indexOf(st.q) >= 0); });
    var box = $('#rank-live');
    if (!rows.length) { box.innerHTML = '<div class="panel note-empty">' + (st.q || st.onlyAll ? '조건에 맞는 학생이 없어요.' : '아직 점수가 없어요. 게임 점수가 저장되면 여기에 순위가 생겨요.') + '</div>'; return; }
    box.innerHTML = '<div class="tablewrap"><table class="t"><thead><tr><th class="r">순위</th><th>학번</th><th>이름</th>' +
      GAMES.map(function (g) { return '<th class="r"><span class="dot" style="--c:' + g.color + '"></span>' + esc(g.name) + '</th>'; }).join('') +
      '<th class="r">총점</th><th class="r">참여</th></tr></thead><tbody>' +
      rows.slice(0, 500).map(function (r) {
        return '<tr class="click" data-sid="' + esc(r.sid) + '"><td class="r"><span class="rank' + (r.rank <= 3 ? ' top' : '') + '">' + r.rank + '</span></td><td class="num">' + esc(r.sid) + '</td><td>' + esc(r.name) + '</td>' +
          GAMES.map(function (g) { var x = r.scores[g.id]; return '<td class="r">' + (!x ? '<span class="none">-</span>' : x.status === 'playing' ? '<span class="playing">진행 중</span>' : fmtNum(x.score)) + '</td>'; }).join('') +
          '<td class="r tot">' + fmtNum(r.total) + '</td><td class="r">' + r.played + '/' + GAMES.length + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (rows.length > 500 ? '<p class="hint">상위 500명만 보여요. 전체는 CSV로 받으세요.</p>' : '');
  }
  main.addEventListener('click', function (e) {
    var tr = e.target.closest('tr.click[data-sid]');
    if (tr && st.tab === 'rank') { openStudent(tr.dataset.sid); }
  });
  function openStudent(sid) {
    st.sid = sid;
    try { sessionStorage.setItem('booth_admin_sid', sid); } catch (e) {}
    go('#/admin/student');
  }

  return { shell: shellRank, bind: bindRank, live: liveRank };
};
})();
