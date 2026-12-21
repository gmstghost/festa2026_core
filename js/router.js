/* 화면 전환: 주소의 #/… 에 맞는 화면을 열고, 떠날 때 later() 로 등록한 정리 작업을 실행 */
(function () {
'use strict';
var App = window.BoothApp;

var cleanups = [];
function later(fn) { cleanups.push(fn); return fn; }
function cleanup() { var c = cleanups; cleanups = []; c.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
/* seq: 화면이 바뀔 때마다 1 증가 (비밀번호 확인 중 화면이 바뀌었는지 볼 때 씀)
   view: 지금 화면, adminSwitch: 관리자 화면이 열려 있을 때 탭을 바꾸는 함수 */
var nav = { seq: 0, view: null, adminSwitch: null };
function setTheme(theme, view) { document.body.className = 'theme-' + theme + ' view-' + view; }
function parseHash() { return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); }

function route() {
  var p = parseHash(), view = p[0] || 'home', arg = p[1];
  if (view === 'admin' && nav.view === 'admin' && nav.adminSwitch) { nav.adminSwitch(arg || 'dash'); return; }
  cleanup();
  nav.seq++;
  nav.view = view;
  window.scrollTo(0, 0);
  if (view === 'kiosk') return App.viewKiosk();
  if (view === 'booth') return arg ? App.viewBooth(arg) : App.viewBoothPicker();
  if (view === 'admin') return App.viewAdmin(arg || 'dash');
  if (view === 'board') return App.viewBoard();
  if (view === 'games') return App.viewGameBoard();
  if (view === 'shift') return App.viewShift();
  nav.view = 'home';
  return App.viewHome();
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

App.nav = nav;
App.later = later;
App.setTheme = setTheme;
App.route = route;
App.go = go;
})();
