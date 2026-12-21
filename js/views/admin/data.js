/* 관리자 탭: 데이터 (내보내기, 복원, 테스트 데이터, 초기화) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games;
var esc = App.esc, pad2 = App.pad2, $ = App.$, stamp = App.stamp, downloadFile = App.downloadFile, toast = App.toast;
var modal = App.modal;

App.adminTabs.data = function (ctx) {
  var st = ctx.st, main = ctx.main, downloadCsv = ctx.downloadCsv;

  function shellData() {
    return '<div class="data-grid">' +
      '<section class="panel"><h2>내보내기</h2><p>순위표는 엑셀에서 바로 열려요. 백업 파일에는 입장, 점수, 기록, 설정, 명단이 모두 들어 있어요.</p><div class="actions"><button type="button" class="btn primary" data-act="csv">순위표 CSV 받기</button><button type="button" class="btn ghost" data-act="json">전체 백업 받기</button></div></section>' +
      '<section class="panel"><h2>백업 복원</h2><p>백업 파일(.json)의 입장, 점수, 설정, 명단으로 덮어써요.</p><div class="actions"><input type="file" accept=".json,application/json" id="restore-file" class="sr"><label for="restore-file" class="btn ghost" tabindex="0">백업 파일 고르기</label></div></section>' +
      '<section class="panel"><h2>테스트 데이터</h2><p>가상 학생 30명을 만들어 화면을 미리 확인해요. 축제 전에 꼭 전체 초기화로 지우세요.</p><div class="actions"><button type="button" class="btn ghost" data-act="seed">테스트 데이터 만들기</button></div></section>' +
      '<section class="panel danger-zone"><h2>전체 초기화</h2><p>입장 기록, 모든 점수, 활동 기록을 지워요. 설정과 명단은 남아요. 되돌릴 수 없으니 먼저 백업을 받으세요.</p><div class="actions"><button type="button" class="btn danger" data-act="reset">전체 초기화</button></div></section>' +
    '</div>';
  }
  function bindData() {
    main.querySelector('[data-act=csv]').addEventListener('click', downloadCsv);
    main.querySelector('[data-act=json]').addEventListener('click', function () {
      var data = { exportedAt: new Date().toISOString(), mode: C.mode, games: GAMES.map(function (g) { return { id: g.id, name: g.name }; }), settings: C.settings, roster: C.roster, players: st.players, scores: st.scores };
      C.db.get('log').then(function (log) {
        data.log = log || {};
        downloadFile('부스백업_' + stamp() + '.json', JSON.stringify(data, null, 1), 'application/json');
      }).catch(function () { data.log = st.log; downloadFile('부스백업_' + stamp() + '.json', JSON.stringify(data, null, 1), 'application/json'); });
    });
    $('label[for=restore-file]').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#restore-file').click(); } });
    $('#restore-file').addEventListener('change', function (e) {
      var file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      file.text().then(function (txt) {
        var d = JSON.parse(txt);
        if (!d || typeof d !== 'object' || !('scores' in d || 'players' in d)) throw new Error('부스 백업 파일이 아니에요.');
        var nPlayers = Object.keys(d.players || {}).length;
        return modal({ title: '백업으로 덮어쓸까요?', body: esc('입장 ' + nPlayers + '명, 점수, 설정, 명단을 이 파일 내용으로 바꿔요. 지금 데이터는 사라져요.'), confirm: '복원하기', danger: true }).then(function (ok) {
          if (!ok) return;
          var upd = { players: d.players || null, scores: d.scores || null, roster: d.roster || null };
          if (d.settings) upd.settings = d.settings;
          if (d.log) upd.log = d.log;
          return C.db.update('', upd).then(function () { C.log('restore', { note: file.name }); toast('백업을 복원했어요.'); });
        });
      }).catch(function (er) { toast('복원 실패: ' + C.friendlyError(er), 'err', 5000); });
    });
    main.querySelector('[data-act=seed]').addEventListener('click', function () {
      modal({ title: '테스트 데이터를 만들까요?', body: '가상 학생 30명의 입장 기록과 점수가 추가돼요. 이미 있는 학번은 건너뛰어요.', confirm: '만들기' }).then(function (ok) { if (ok) seed(30); });
    });
    main.querySelector('[data-act=reset]').addEventListener('click', function () {
      modal({ title: '전체 초기화', body: '입장 기록, 모든 점수, 활동 기록이 지워져요. 계속하려면 <b>초기화</b>라고 입력하세요.', input: { placeholder: '초기화', label: '확인 문구' }, confirm: '모두 지우기', danger: true, validate: function (v) { return v.trim() === '초기화' ? '' : '"초기화"라고 입력해야 지워져요.'; } }).then(function (v) {
        if (v === null) return;
        C.db.update('', { players: null, scores: null, log: null }).then(function () { C.log('reset', {}); toast('모두 지웠어요.'); }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
      });
    });
  }
  var SEED_LAST = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오'];
  var SEED_FIRST = ['하늘', '바다', '서준', '지우', '하윤', '도윤', '서연', '민준', '예린', '시우', '지호', '수아', '은우', '채원'];
  function seed(n) {
    var s = C.settings, len = s.idMin, upd = {}, now = C.now(), made = 0, tries = 0;
    var rosterIds = s.useRoster ? Object.keys(C.roster || {}) : [];
    while (made < n && tries < n * 20) {
      tries++;
      var sid;
      if (rosterIds.length) sid = rosterIds[Math.floor(Math.random() * rosterIds.length)];
      else if (len === 5) sid = '' + (1 + Math.floor(Math.random() * 3)) + pad2(1 + Math.floor(Math.random() * 10)) + pad2(1 + Math.floor(Math.random() * 30));
      else { sid = '' + (1 + Math.floor(Math.random() * 9)); while (sid.length < len) sid += Math.floor(Math.random() * 10); }
      if (st.players[sid] || upd['players/' + sid]) continue;
      var at = now - Math.floor(Math.random() * 2 * 3600 * 1000);
      upd['players/' + sid] = { at: at, by: '테스트', name: SEED_LAST[Math.floor(Math.random() * SEED_LAST.length)] + SEED_FIRST[Math.floor(Math.random() * SEED_FIRST.length)] };
      GAMES.forEach(function (g) {
        if (Math.random() < 0.65) {
          var max = Number(s.maxScore[g.id]) > 0 ? Number(s.maxScore[g.id]) : 100;
          upd['scores/' + g.id + '/' + sid] = { score: Math.floor(Math.random() * (max + 1)), at: at + Math.floor(Math.random() * 3600 * 1000), by: '테스트' };
        }
      });
      made++;
    }
    C.db.update('', upd).then(function () { C.log('seed', { note: made + '명' }); toast('테스트 학생 ' + made + '명을 만들었어요.'); }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
  }

  return { shell: shellData, bind: bindData };
};
})();
