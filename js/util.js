/* 작은 도구: 글자·시간 형식, DOM 찾기, 기기 저장소, 파일 내려받기 */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games;

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function pad2(n) { return String(n).padStart(2, '0'); }
function fmtTime(t) { if (!t) return ''; var d = new Date(t); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
function fmtDT(t) { if (!t) return ''; var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + fmtTime(t); }
function fmtNum(n) { return Number(n || 0).toLocaleString('ko-KR'); }
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function throttle(fn) { var q = false; return function () { if (q) return; q = true; setTimeout(function () { q = false; fn(); }, 60); }; }
function ls(key, val) {
  try {
    if (val === undefined) return JSON.parse(localStorage.getItem(key));
    if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val));
  } catch (e) { return null; }
}
function idRuleText() {
  var s = C.settings;
  return s.idMin === s.idMax ? s.idMin + '자리' : s.idMin + '~' + s.idMax + '자리';
}
function manualGames() { return GAMES.filter(function (g) { return g.input === 'manual'; }); }
function hasBatchim(word) {
  var c = String(word).charCodeAt(String(word).length - 1);
  return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
}
function joinKo(names) {
  if (names.length <= 1) return names.join('');
  var head = names.slice(0, -1).join(', ');
  return head + (hasBatchim(head) ? '과 ' : '와 ') + names[names.length - 1];
}
function stamp() { var d = new Date(); return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '_' + pad2(d.getHours()) + pad2(d.getMinutes()); }
function downloadFile(name, text, type) {
  var blob = new Blob([text], { type: type });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

App.esc = esc;
App.pad2 = pad2;
App.fmtTime = fmtTime;
App.fmtDT = fmtDT;
App.fmtNum = fmtNum;
App.$ = $;
App.$$ = $$;
App.throttle = throttle;
App.ls = ls;
App.idRuleText = idRuleText;
App.manualGames = manualGames;
App.joinKo = joinKo;
App.stamp = stamp;
App.downloadFile = downloadFile;
})();
