/* 화면 잠금: 부스 관리자 / 관리자 비밀번호 확인 (실제 DB 권한은 로그인 계정이 정함) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core;
var esc = App.esc, ls = App.ls, modal = App.modal;

function askPin(title, allowed, hint) {
  return modal({
    title: title, input: { type: 'password', mode: 'numeric', placeholder: '비밀번호', label: '비밀번호' },
    body: hint ? esc(hint) : '',
    validate: function (v) { return allowed.indexOf(C.hashPin(String(v).trim())) >= 0 ? '' : '비밀번호가 맞지 않아요.'; }
  }).then(function (v) { return v === null ? null : C.hashPin(String(v).trim()); });
}
function staffOk() {
  var v = ls('booth_staff_ok');
  return !!v && (v === C.settings.staffPin || v === C.settings.adminPin);
}
function requireStaff() {
  if (staffOk()) return Promise.resolve(true);
  return askPin('부스 관리자 비밀번호', [C.settings.staffPin, C.settings.adminPin]).then(function (h) {
    if (!h) return false;
    ls('booth_staff_ok', h);
    return true;
  });
}
function adminOk() {
  try { return sessionStorage.getItem('booth_admin_ok') === C.settings.adminPin; } catch (e) { return false; }
}
function requireAdmin() {
  if (!C.isAdmin) {
    return modal({
      title: '관리자 계정이 필요해요',
      body: esc('지금 이 기기는 ' + (C.accountName() || '다른 계정') + '(으)로 로그인되어 있어요. 관리자 화면은 관리자 계정으로 로그인해야 쓸 수 있어요. 로그아웃하고 관리자 계정으로 다시 로그인할까요?'),
      confirm: '로그아웃하고 다시 로그인'
    }).then(function (ok) { if (ok) C.signOut(); return false; });
  }
  if (adminOk()) return Promise.resolve(true);
  var hint = C.settings.adminPin === C.DEFAULT_PIN_HASH ? '처음 비밀번호는 0000이에요. 들어가서 설정 탭에서 꼭 바꾸세요.' : '';
  return askPin('관리자 비밀번호', [C.settings.adminPin], hint).then(function (h) {
    if (!h) return false;
    try { sessionStorage.setItem('booth_admin_ok', h); } catch (e) {}
    return true;
  });
}

App.askPin = askPin;
App.requireStaff = requireStaff;
App.requireAdmin = requireAdmin;
})();
