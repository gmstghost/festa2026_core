/* 시작: DB에 연결한 뒤 첫 화면을 엶. 맨 마지막에 불러옵니다. */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, app = App.root;
var esc = App.esc, route = App.route;

app.innerHTML = '<div class="center"><div class="spinner"></div><p>DB에 연결하고 있어요…</p></div>';
C.start().then(function () {
  window.addEventListener('hashchange', route);
  route();
}).catch(function (e) {
  document.body.className = 'theme-blue';
  app.innerHTML = '<div class="center"><h1>시작하지 못했어요</h1><p>' + esc(C.friendlyError(e)) + '</p><p class="hint">config.js를 고친 뒤 새로고침하세요. 자세한 방법은 README.md에 있어요.</p><button class="btn yellow" type="button" onclick="location.reload()">새로고침</button></div>';
});
})();
