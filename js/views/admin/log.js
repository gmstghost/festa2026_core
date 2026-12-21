/* 관리자 탭: 기록 */
(function () {
'use strict';
var App = window.BoothApp;
var esc = App.esc, $ = App.$;

App.adminTabs.log = function (ctx) {
  var st = ctx.st, live = ctx.live, logList = ctx.logList, logRow = ctx.logRow, logLabel = ctx.logLabel;

  function shellLog() {
    var types = Object.keys(logLabel);
    return '<div class="toolbar"><select class="in" id="log-type" aria-label="종류">' +
      '<option value="">모든 종류</option>' + types.map(function (t) { return '<option value="' + t + '"' + (st.logType === t ? ' selected' : '') + '>' + logLabel[t] + '</option>'; }).join('') +
      '</select><span class="hint">최근 400건까지 보여요.</span></div><div id="log-live"></div>';
  }
  function bindLog() { $('#log-type').addEventListener('change', function (e) { st.logType = e.target.value; live(); }); }
  function liveLog() {
    var list = logList().filter(function (e) { return !st.logType || e.type === st.logType; });
    var box = $('#log-live');
    if (!list.length) { box.innerHTML = '<div class="panel note-empty">기록이 없어요.</div>'; return; }
    box.innerHTML = '<div class="tablewrap"><table class="t"><thead><tr><th>시각</th><th>종류</th><th>학번</th><th>게임</th><th>내용</th><th>기기</th></tr></thead><tbody>' +
      list.map(function (e) {
        var r = logRow(e);
        return '<tr><td class="num">' + r.time + '</td><td>' + esc(r.type) + '</td><td class="num">' + esc(r.sid) + '</td><td>' + (r.game ? '<span class="dot" style="--c:' + r.gcolor + '"></span>' + esc(r.game) : '') + '</td><td>' + esc(r.detail) + '</td><td>' + esc(r.by) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  return { shell: shellLog, bind: bindLog, live: liveLog };
};
})();
