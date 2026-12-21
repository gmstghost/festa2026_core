/* 관리자 (#/admin/{탭}): 틀, DB 구독, 탭 전환. 탭 내용은 같은 폴더의 다른 파일에 있음 */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games, app = App.root;
var esc = App.esc, fmtTime = App.fmtTime, fmtDT = App.fmtDT, $ = App.$, $$ = App.$$, throttle = App.throttle;
var stamp = App.stamp, downloadFile = App.downloadFile, nav = App.nav, later = App.later, setTheme = App.setTheme, go = App.go;
var toast = App.toast, mountConn = App.mountConn, requireAdmin = App.requireAdmin;

var ADMIN_TABS = [['dash', '현황'], ['rank', '순위'], ['student', '학생 조회'], ['log', '기록'], ['settings', '설정'], ['data', '데이터']];
var LOG_LABEL = { entry: '입장 등록', 'entry-delete': '입장 기록 삭제', start: '게임 시작', score: '점수 저장', edit: '점수 수정', 'delete': '점수 삭제', undo: '입력 되돌림', release: '시도 취소', rename: '이름 수정', reset: '전체 초기화', restore: '백업 복원', seed: '테스트 데이터' };

function viewAdmin(tab) {
  setTheme('paper', 'admin');
  var seq = nav.seq;
  app.innerHTML = '<div class="center"><p class="hint">관리자 확인 중…</p></div>';
  requireAdmin().then(function (ok) {
    if (seq !== nav.seq) return;
    if (!ok) { nav.view = null; go('#/'); return; }
    renderAdmin(tab);
  });
}

function renderAdmin(firstTab) {
  var st = { tab: null, players: {}, scores: {}, log: {}, sid: (function () { try { return sessionStorage.getItem('booth_admin_sid') || ''; } catch (e) { return ''; } })(), q: '', onlyAll: false, logType: '', dirty: false };
  app.innerHTML =
    '<div class="adm">' +
      '<header class="adm-top"><span class="adm-brand">' + esc(C.settings.title) + ' 관리자</span>' +
      '<nav class="adm-tabs" aria-label="관리자 메뉴">' + ADMIN_TABS.map(function (t) { return '<a class="adm-tab" href="#/admin/' + t[0] + '" data-tab="' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</nav>' +
      '<span class="adm-right"><span class="conn"></span><a href="#/">나가기</a></span></header>' +
      '<main class="adm-main" id="adm-main"></main>' +
    '</div>';
  mountConn();
  var main = $('#adm-main');
  var refresh = throttle(function () {
    var a = document.activeElement;
    if (a && main.contains(a) && a.matches('input,textarea,select') && st.tab !== 'rank') { st.dirty = true; return; }
    live();
  });
  main.addEventListener('focusout', function () { setTimeout(function () { if (st.dirty && !(document.activeElement && main.contains(document.activeElement) && document.activeElement.matches('input,textarea,select'))) { st.dirty = false; live(); } }, 0); });
  function onErr(err) { toast('DB 읽기 오류: ' + C.friendlyError(err), 'err', 6000); }
  later(C.db.on('players', function (v) { st.players = v || {}; refresh(); }, null, onErr));
  later(C.db.on('scores', function (v) { st.scores = v || {}; refresh(); }, null, onErr));
  later(C.db.on('log', function (v) { st.log = v || {}; refresh(); }, { limitToLast: 400 }, onErr));
  later(C.onSettings(function () { refresh(); }));
  later(function () { nav.adminSwitch = null; });

  function table() { return C.buildTable(st.players, st.scores); }
  function logList() {
    return Object.keys(st.log).sort().reverse().map(function (k) { var e = st.log[k] || {}; e.key = k; return e; });
  }
  function logRow(e) {
    var g = e.game && C.game(e.game);
    var detail = '';
    if (e.type === 'score') detail = e.score + '점';
    else if (e.type === 'edit') detail = (e.prev == null ? '없음' : e.prev + '점') + '에서 ' + e.score + '점으로';
    else if ((e.type === 'delete' || e.type === 'undo') && e.prev != null) detail = e.prev + '점 지움';
    else if (e.note) detail = e.note;
    return { time: fmtTime(e.t), type: LOG_LABEL[e.type] || e.type, sid: e.sid || '', game: g ? g.name : '', gcolor: g ? g.color : '', detail: detail, by: e.by || '' };
  }

  function downloadCsv() {
    var rows = table().filter(function (r) { return r.played > 0 || r.enteredAt; });
    var head = ['순위', '학번', '이름'].concat(GAMES.map(function (g) { return g.name; }), ['총점', '참여 게임 수', '입장 시각', '마지막 기록 시각']);
    var lines = [head].concat(rows.map(function (r) {
      return [r.played ? r.rank : '', r.sid, r.name].concat(GAMES.map(function (g) { var x = r.scores[g.id]; return !x ? '' : x.status === 'playing' ? '진행 중' : x.score; }),
        [r.total, r.played, fmtDT(r.enteredAt), fmtDT(r.lastAt)]);
    }));
    var csv = '\ufeff' + lines.map(function (l) { return l.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    downloadFile('순위표_' + stamp() + '.csv', csv, 'text/csv;charset=utf-8');
  }

  /* 탭 파일(js/views/admin/*.js)에 넘겨주는 공용 값. 탭은 { shell: 틀 HTML, bind: 이벤트 연결, live: DB 값이 바뀔 때 다시 그리기 } */
  var ctx = { st: st, main: main, live: live, table: table, logList: logList, logRow: logRow, logLabel: LOG_LABEL, downloadCsv: downloadCsv };
  var TABS = {};
  ADMIN_TABS.forEach(function (t) { TABS[t[0]] = App.adminTabs[t[0]](ctx); });
  function live() { var t = TABS[st.tab]; if (t && t.live) t.live(); }
  nav.adminSwitch = function (tab) {
    if (!TABS[tab]) tab = 'dash';
    st.tab = tab; st.dirty = false;
    $$('.adm-tab').forEach(function (a) { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    main.innerHTML = TABS[tab].shell();
    if (TABS[tab].bind) TABS[tab].bind();
    live();
    window.scrollTo(0, 0);
  };
  nav.adminSwitch(firstTab);
}

App.viewAdmin = viewAdmin;
})();
