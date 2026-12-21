/* 홈 (#/) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, app = App.root;
var esc = App.esc, $ = App.$, manualGames = App.manualGames, joinKo = App.joinKo, setTheme = App.setTheme, toast = App.toast;
var modal = App.modal, mountConn = App.mountConn;

function viewHome() {
  setTheme('blue', 'home');
  var s = C.settings;
  var manual = manualGames().map(function (g) { return g.name; });
  function tile(mode, stub, title, desc) {
    return '<a class="tile ticket" href="#/' + mode + '" data-mode="' + mode + '"><span class="tile-stub">' + stub + '</span><span class="tile-main"><strong>' + title + '</strong><span>' + desc + '</span></span></a>';
  }
  app.innerHTML =
    '<div class="home">' +
      '<header class="topbar"><span class="home-kicker">부스 운영 프로그램</span><span class="conn"></span></header>' +
      '<h1 class="home-title">' + esc(s.title) + '</h1>' +
      '<p class="home-lead">이 기기를 어디에 둘지 고르세요.</p>' +
      '<nav class="tiles" aria-label="모드 선택">' +
        tile('kiosk', '입구', '입장 키오스크', '학번으로 입장 등록하고, 내 점수를 확인해요.') +
        tile('booth', '부스', '점수 입력', (manual.length ? esc(joinKo(manual)) + ' 부스에서' : '부스에서') + ' 관리자가 점수를 입력해요.') +
        tile('board', '무대', '전광판', '실시간 순위를 TV나 프로젝터에 크게 띄워요.') +
        tile('games', '무대', '게임별 전광판', '게임마다 순위를 따로 보여줘요. 두 번째 모니터에 띄워요.') +
        tile('shift', '운영', '운영 시간표', '1타임, 2타임 운영 인원과 AS 담당자 연락처를 봐요.') +
        tile('admin', '본부', '관리자', '현황, 순위, 점수 수정, 설정, 백업을 관리해요.') +
      '</nav>' +
      (C.mode === 'demo' ? '<p class="notice">데모 모드예요. 이 브라우저 안에만 저장되고 다른 기기와 공유되지 않아요. 축제 때는 config.js에 Firebase 설정을 넣으세요.</p>' : '') +
      '<form class="device" id="devform"><label for="devname">이 기기 이름</label><input id="devname" maxlength="30" placeholder="예: 레이저총 부스 폰" value="' + esc(C.deviceName()) + '"><button class="btn yellow" type="submit">저장</button><span class="hint">점수 기록에 어느 기기에서 입력했는지 남아요.</span></form>' +
      (C.user ? '<div class="account"><span>로그인: <b>' + esc(C.accountName()) + '</b>' + (C.isAdmin ? ' (관리자)' : '') + '</span><button class="btn ghost" type="button" data-act="signout">로그아웃</button></div>' : '') +
    '</div>';
  mountConn();
  if (C.user) $('[data-act=signout]').addEventListener('click', function () {
    modal({ title: '로그아웃할까요?', body: '이 기기에서 로그아웃하고 로그인 화면으로 돌아가요.', confirm: '로그아웃' }).then(function (ok) { if (ok) C.signOut(); });
  });
  $('[data-mode=kiosk]').addEventListener('click', function () {
    var d = document.documentElement;
    if (d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen().catch(function () {});
  });
  $('#devform').addEventListener('submit', function (e) {
    e.preventDefault();
    C.setDeviceName($('#devname').value.trim());
    toast('기기 이름을 저장했어요.');
  });
}

App.viewHome = viewHome;
})();
