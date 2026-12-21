/* 화면 코드가 함께 쓰는 이름 공간. config.js, booth-sdk.js 다음, 다른 js/ 파일보다 먼저 불러옵니다.
   각 파일은 쓰는 것을 맨 위에서 App.* 으로 가져오고, 내보낼 것을 맨 아래에서 App.* 에 넣습니다. */
(function () {
'use strict';
window.BoothApp = {
  core: window.BoothCore,                  // DB, 설정, 규칙 (booth-sdk.js)
  games: window.BoothCore.games,           // config.js 의 게임 목록
  root: document.getElementById('app'),    // 화면을 그리는 자리
  adminTabs: {}                            // 관리자 탭 (js/views/admin/*.js 가 등록)
};
})();
