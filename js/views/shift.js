/* 운영 시간표 (#/shift)
   settings/shift 에 저장: people/{id} {name, slot(0=미배정,1,2)}, times/t1·t2 {start,end}, contacts/{id} {name, phone}
   보기는 부스 관리자 비밀번호, 고치기는 관리자 계정만 (settings 보안 규칙을 그대로 씀) */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, app = App.root;
var esc = App.esc, $ = App.$, $$ = App.$$, stamp = App.stamp, downloadFile = App.downloadFile, nav = App.nav;
var later = App.later, setTheme = App.setTheme, go = App.go, toast = App.toast, modal = App.modal, mountConn = App.mountConn;
var requireStaff = App.requireStaff, drawShiftImage = App.drawShiftImage;

function viewShift() {
  setTheme('blue', 'shift');
  var seq = nav.seq;
  app.innerHTML = '<div class="center"><p class="hint">비밀번호 확인 중…</p></div>';
  requireStaff().then(function (ok) {
    if (seq !== nav.seq) return;
    if (!ok) { go('#/'); return; }
    renderShift();
  });
}
function renderShift() {
  var ROOT = 'settings/shift', canEdit = C.isAdmin, editing = null;
  var COLORS = ['#B9C2F5', '#FF5C8A', '#2FD08A'], LABELS = ['배정 전', '1타임', '2타임'];
  function col(n) {
    return '<section class="sh-card sh-col' + (n ? '' : ' sh-pool') + '" data-drop="' + n + '" style="--c:' + COLORS[n] + '"><div class="sh-colhead"><h2>' + LABELS[n] + '</h2><span class="sh-count num" id="sh-n' + n + '"></span></div>' +
      (n ? '<div class="sh-time num" data-slot="' + n + '">' + (canEdit
        ? '<input class="in" type="time" name="start" aria-label="' + n + '타임 시작 시각"> ~ <input class="in" type="time" name="end" aria-label="' + n + '타임 끝 시각">'
        : '') + '</div>' : '') + '<ul class="sh-list" id="sh-l' + n + '"></ul></section>';
  }
  app.innerHTML =
    '<div class="sh">' +
      '<header class="topbar"><a class="back" href="#/">‹ 처음</a><span class="conn"></span></header>' +
      '<div class="sh-head"><h1>운영 시간표</h1><div class="toolbar"><label class="chk"><input type="checkbox" id="sh-withtel" checked> 이미지에 담당자 연락처 넣기</label><button type="button" class="btn yellow" data-act="image">이미지로 저장</button></div></div>' +
      '<section class="sh-card"><h2>프로그램 총괄 · AS 담당자</h2><ul class="sh-list" id="sh-contacts"></ul>' +
        (canEdit ? '<form class="toolbar" id="sh-cform" autocomplete="off" novalidate style="margin-top:10px"><input class="in" name="name" maxlength="20" placeholder="이름" aria-label="담당자 이름"><input class="in" name="phone" type="tel" maxlength="20" placeholder="010-0000-0000" aria-label="담당자 연락처"><button class="btn yellow" type="submit">담당자 추가</button><button class="btn ghost" type="button" data-act="c-cancel" hidden>취소</button></form>' : '') +
      '</section>' +
      (canEdit
        ? '<section class="sh-card sh-sec"><h2>운영 인원 추가</h2><form class="toolbar" id="sh-form" autocomplete="off" novalidate><input class="in" name="names" style="flex:1 1 240px" placeholder="이름 (여러 명은 쉼표로 구분)" aria-label="운영 인원 이름"><button class="btn yellow" type="submit">추가</button></form><p class="hint" style="margin:10px 0 0">추가한 이름을 끌어서 1타임이나 2타임에 놓으세요. 휴대폰에서는 이름 왼쪽 ⠿ 를 잡고 끌어요.</p></section>'
        : '<p class="hint sh-sec">시간표는 관리자 계정으로 로그인한 기기에서 고칠 수 있어요.</p>') +
      '<div class="sh-cols' + (canEdit ? ' sh-edit' : '') + '">' + (canEdit ? col(0) : '') + col(1) + col(2) + '</div>' +
    '</div>';
  mountConn();
  var root = $('.sh'), cform = $('#sh-cform'), form = $('#sh-form');

  function data() { return C.settings.shift || {}; }
  function list(kind) {
    var m = data()[kind] || {};
    return Object.keys(m).sort().map(function (id) { return Object.assign({ id: id }, m[id]); });
  }
  function slotOf(p) { return p.slot === 1 || p.slot === 2 ? p.slot : 0; }
  function timeText(n) { var t = (data().times || {})['t' + n] || {}; return t.start || t.end ? (t.start || '') + ' ~ ' + (t.end || '') : ''; }
  function fail(e) { toast(C.friendlyError(e), 'err', 5000); }
  /* 연결을 확인하고 저장. 끊겨 있으면 저장하지 않고 알려줌 */
  function write(fn) { return Promise.resolve().then(function () { C.requireOnline(); return fn(); }); }

  var drag = null;
  function render() {
    if (drag && drag.ghost) { drag.stale = true; return; }   // 끄는 중에는 목록을 다시 그리지 않음
    var people = list('people'), times = data().times || {};
    (canEdit ? [0, 1, 2] : [1, 2]).forEach(function (n) {
      var rows = people.filter(function (p) { return slotOf(p) === n; });
      $('#sh-n' + n).textContent = rows.length + '명';
      $('#sh-l' + n).innerHTML = rows.map(function (p) {
        return '<li data-id="' + esc(p.id) + '">' +
          (canEdit ? '<button type="button" class="sh-grip" aria-label="' + esc(p.name) + ' 옮기기. 끌어서 놓거나 숫자 1, 2, 0(배정 전) 키를 누르세요">⠿</button>' : '') +
          '<span class="nm">' + esc(p.name) + '</span>' +
          (canEdit ? '<button type="button" class="sh-x" data-act="p-del" aria-label="' + esc(p.name) + ' 삭제">✕</button>' : '') + '</li>';
      }).join('') || '<li class="empty">' + (!canEdit ? '아직 배정된 사람이 없어요' : n ? '여기로 끌어다 놓으세요' : people.length ? '모두 배정했어요' : '이름을 추가하세요') + '</li>';
      if (!n) return;
      var box = $('.sh-time[data-slot="' + n + '"]'), t = times['t' + n] || {};
      if (canEdit) $$('input', box).forEach(function (i) { if (i !== document.activeElement) i.value = t[i.name] || ''; });
      else box.textContent = timeText(n) || '시간 미정';
    });
    $('#sh-contacts').innerHTML = list('contacts').map(function (c) {
      return '<li data-id="' + esc(c.id) + '"><span class="nm">' + esc(c.name) + '</span><a class="tel num" href="tel:' + esc(String(c.phone).replace(/[^0-9+]/g, '')) + '">' + esc(c.phone) + '</a>' +
        (canEdit ? '<button type="button" class="btn small ghost" data-act="c-edit">수정</button><button type="button" class="btn small ghost" data-act="c-del" aria-label="' + esc(c.name) + ' 삭제">삭제</button>' : '') + '</li>';
    }).join('') || '<li class="empty">아직 등록된 담당자가 없어요.</li>';
  }
  later(C.onSettings(render));
  render();

  $('[data-act=image]').addEventListener('click', function (e) {
    var btn = e.currentTarget;
    btn.disabled = true;
    drawShiftImage({
      withTel: $('#sh-withtel').checked, contacts: list('contacts'), people: list('people'),
      slotOf: slotOf, timeText: timeText, colors: COLORS, labels: LABELS
    }).then(function (blob) {
      downloadFile('운영시간표_' + stamp() + '.png', blob, 'image/png');
      var left = list('people').filter(function (p) { return !slotOf(p); }).length;
      toast('이미지를 저장했어요.' + (left ? ' 배정 전인 ' + left + '명은 빠져 있어요.' : ''), '', 4500);
    }).catch(fail).then(function () { btn.disabled = false; });
  });
  if (!canEdit) return;

  /* 끌어서 배정: 마우스는 줄 전체, 터치는 손잡이(⠿)만 잡음 (목록 위에서도 스크롤되도록) */
  function move(id, slot) {
    var x = list('people').filter(function (p) { return p.id === id; })[0];
    if (!x || slotOf(x) === slot) return Promise.resolve();
    return write(function () { return C.db.set(ROOT + '/people/' + id, { name: x.name, slot: slot }); }).catch(fail);
  }
  function dropAt(x, y) { var el = document.elementFromPoint(x, y); return el && el.closest('[data-drop]'); }
  function follow() {
    drag.ghost.style.transform = 'translate(' + (drag.x + 12) + 'px,' + (drag.y - 24) + 'px)';
    var over = dropAt(drag.x, drag.y);
    $$('.sh-col').forEach(function (c) { c.classList.toggle('over', c === over); });
  }
  function autoScroll() {
    if (!drag || !drag.ghost) return;
    var edge = 70, dy = drag.y < edge ? -10 : drag.y > window.innerHeight - edge ? 10 : 0;
    if (dy) { window.scrollBy(0, dy); follow(); }
    requestAnimationFrame(autoScroll);
  }
  function endDrag(drop) {
    var d = drag;
    drag = null;
    if (!d || !d.ghost) return;
    var over = drop && dropAt(d.x, d.y);
    d.ghost.remove();
    d.li.classList.remove('dragging');
    document.body.classList.remove('sh-dragging');
    $$('.sh-col').forEach(function (c) { c.classList.remove('over'); });
    if (d.stale) render();
    if (over) move(d.id, Number(over.dataset.drop));
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.ghost) {
      if (Math.abs(drag.x - drag.x0) + Math.abs(drag.y - drag.y0) < 6) return;
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'sh-ghost';
      drag.ghost.textContent = $('.nm', drag.li).textContent;
      document.body.appendChild(drag.ghost);
      drag.li.classList.add('dragging');
      document.body.classList.add('sh-dragging');
      requestAnimationFrame(autoScroll);
    }
    follow();
  }
  function onUp(e) { if (drag && e.pointerId === drag.pid) { drag.x = e.clientX; drag.y = e.clientY; endDrag(true); } }
  function onCancel(e) { if (drag && e.pointerId === drag.pid) endDrag(false); }
  function onEsc(e) { if (e.key === 'Escape') endDrag(false); }
  $('.sh-cols').addEventListener('pointerdown', function (e) {
    var li = e.target.closest('li[data-id]');
    if (!li || drag || e.button !== 0 || e.target.closest('.sh-x')) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.sh-grip')) return;
    drag = { id: li.dataset.id, li: li, pid: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, ghost: null };
  });
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);
  document.addEventListener('keydown', onEsc);
  later(function () {
    endDrag(false);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('keydown', onEsc);
  });
  $('.sh-cols').addEventListener('keydown', function (e) {
    var grip = e.target.closest('.sh-grip');
    if (!grip || !/^[012]$/.test(e.key)) return;
    e.preventDefault();
    var id = grip.closest('li').dataset.id;
    move(id, Number(e.key)).then(function () { var li = $$('.sh-cols li[data-id]').filter(function (l) { return l.dataset.id === id; })[0]; if (li) $('.sh-grip', li).focus(); });
  });

  function setEditing(c) {
    editing = c ? c.id : null;
    cform.name.value = c ? c.name : '';
    cform.phone.value = c ? c.phone : '';
    $('[type=submit]', cform).textContent = c ? '수정 저장' : '담당자 추가';
    $('[data-act=c-cancel]', cform).hidden = !c;
    if (c) cform.name.focus();
  }
  cform.addEventListener('submit', function (e) {
    e.preventDefault();
    var vn = C.validateName(cform.name.value), phone = cform.phone.value.trim(), digits = phone.replace(/[^0-9]/g, '');
    if (!vn.ok) { toast(vn.msg, 'err'); cform.name.focus(); return; }
    if (!/^[0-9+() -]+$/.test(phone) || digits.length < 3) { toast('연락처를 숫자로 입력하세요.', 'err'); cform.phone.focus(); return; }
    if (/^010[0-9]{8}$/.test(phone)) phone = phone.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3');
    var rec = { name: vn.name, phone: phone }, id = editing, btn = $('[type=submit]', cform);
    btn.disabled = true;
    write(function () { return id ? C.db.set(ROOT + '/contacts/' + id, rec) : C.db.push(ROOT + '/contacts', rec); })
      .then(function () { setEditing(null); toast('담당자를 저장했어요.'); }).catch(fail).then(function () { btn.disabled = false; });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var seen = {}, add = [], dup = [], bad = '';
    list('people').forEach(function (p) { seen[p.name] = true; });
    form.names.value.split(/[,\n，、]/).filter(function (x) { return x.trim(); }).forEach(function (raw) {
      var v = C.validateName(raw);
      if (!v.ok) { bad = bad || v.msg; return; }
      if (seen[v.name]) { dup.push(v.name); return; }
      seen[v.name] = true; add.push(v.name);
    });
    if (bad) { toast(bad, 'err'); return; }
    if (!add.length) { toast(dup.length ? '이미 있는 이름이에요: ' + dup.join(', ') + '. 동명이인은 "김하늘B"처럼 구분하세요.' : '이름을 입력하세요.', 'err', 4500); return; }
    var btn = $('[type=submit]', form);
    btn.disabled = true;
    write(function () { return Promise.all(add.map(function (n) { return C.db.push(ROOT + '/people', { name: n, slot: 0 }); })); })
      .then(function () {
        form.names.value = ''; form.names.focus();
        toast(add.length + '명을 추가했어요.' + (dup.length ? ' 이미 있어서 뺀 이름: ' + dup.join(', ') : ''));
      }).catch(fail).then(function () { btn.disabled = false; });
  });
  root.addEventListener('change', function (e) {
    var box = e.target.closest('.sh-time');
    if (!box) return;
    write(function () { return C.db.set(ROOT + '/times/t' + box.dataset.slot + '/' + e.target.name, e.target.value || null); }).catch(fail);
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b || b.dataset.act === 'image') return;
    if (b.dataset.act === 'c-cancel') { setEditing(null); return; }
    var id = b.closest('li').dataset.id, act = b.dataset.act;
    var x = list(act === 'c-edit' || act === 'c-del' ? 'contacts' : 'people').filter(function (r) { return r.id === id; })[0];
    if (!x) return;
    if (act === 'c-edit') { setEditing(x); return; }
    modal({ title: x.name + ' 삭제할까요?', body: act === 'c-del' ? '이름과 연락처를 지워요.' : '운영 인원에서 지워요.', confirm: '삭제', danger: true }).then(function (ok) {
      if (!ok) return;
      return write(function () { return C.db.remove(ROOT + (act === 'c-del' ? '/contacts/' : '/people/') + id); }).then(function () {
        if (editing === id) setEditing(null);
        toast('지웠어요.');
      });
    }).catch(fail);
  });
}

App.viewShift = viewShift;
})();
