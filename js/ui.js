/* 여러 화면이 같이 쓰는 조각: 토스트, 모달, 연결 표시, 숫자 키패드 */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, app = App.root;
var esc = App.esc, $ = App.$, $$ = App.$$, later = App.later;

var toastTimer = null;
function toast(msg, kind, ms) {
  var t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show' + (kind === 'err' ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.className = 'toast'; }, ms || 3000);
}

function modal(o) {
  return new Promise(function (resolve) {
    var wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'm-title');
    wrap.innerHTML = '<form class="modal" novalidate><h2 id="m-title">' + esc(o.title) + '</h2>' +
      (o.body ? '<div class="m-body">' + o.body + '</div>' : '') +
      (o.input ? '<input class="m-input" autocomplete="off" type="' + (o.input.type || 'text') + '" inputmode="' + (o.input.mode || 'text') + '" placeholder="' + esc(o.input.placeholder || '') + '" aria-label="' + esc(o.input.label || o.title) + '">' : '') +
      '<p class="m-err" aria-live="polite"></p><div class="m-actions">' +
      (o.cancel === false ? '' : '<button type="button" class="btn ghost" data-act="cancel">' + esc(o.cancel || '취소') + '</button>') +
      '<button type="submit" class="btn ' + (o.danger ? 'danger' : 'primary') + '">' + esc(o.confirm || '확인') + '</button></div></form>';
    document.body.appendChild(wrap);
    var form = $('form', wrap), inp = $('.m-input', wrap), err = $('.m-err', wrap);
    var prev = document.activeElement;
    (inp || $('[type=submit]', wrap)).focus();
    function done(v) {
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      if (prev && prev.focus) try { prev.focus(); } catch (e) {}
      resolve(v);
    }
    function onKey(e) { if (e.key === 'Escape' && o.cancel !== false) { e.preventDefault(); e.stopPropagation(); done(null); } }
    document.addEventListener('keydown', onKey, true);
    var cb = $('[data-act=cancel]', wrap);
    if (cb) cb.onclick = function () { done(null); };
    form.onsubmit = function (e) {
      e.preventDefault();
      var v = inp ? inp.value : true;
      if (o.validate) {
        var m = o.validate(v);
        if (m) { err.textContent = m; if (inp) inp.select(); return; }
      }
      done(v);
    };
  });
}
function modalOpen() { return !!document.querySelector('.modal-wrap'); }

/* 연결 표시 */
function mountConn(root) {
  $$('.conn', root || app).forEach(function (el) {
    later(C.onConnection(function (c) {
      el.className = 'conn ' + (C.mode === 'demo' ? 'demo' : c ? 'on' : 'off');
      el.textContent = C.mode === 'demo' ? '데모 모드' : c ? 'DB 연결됨' : '연결 끊김';
    }));
  });
}

function keypadHTML(goLabel) {
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'];
  return keys.map(function (k) {
    if (k === 'del') return '<button type="button" class="key del" data-key="del">지우기</button>';
    if (k === 'go') return '<button type="button" class="key go" data-key="go">' + esc(goLabel) + '</button>';
    return '<button type="button" class="key" data-key="' + k + '">' + k + '</button>';
  }).join('');
}
function keyFromEvent(e) {
  if (modalOpen()) return null;
  if (e.target && e.target.matches && e.target.matches('input,textarea,select')) return null;
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (/^[0-9]$/.test(e.key)) return e.key;
  if (e.key === 'Backspace') return 'del';
  if (e.key === 'Enter') return 'go';
  if (e.key === 'Escape') return 'esc';
  return null;
}

App.toast = toast;
App.modal = modal;
App.modalOpen = modalOpen;
App.mountConn = mountConn;
App.keypadHTML = keypadHTML;
App.keyFromEvent = keyFromEvent;
})();
