/* 관리자 탭: 설정 */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games;
var esc = App.esc, $ = App.$, ls = App.ls, toast = App.toast, modal = App.modal;

App.adminTabs.settings = function (ctx) {
  function shellSettings() {
    var s = C.settings;
    var rosterKeys = Object.keys(C.roster || {}).sort();
    return '<form class="panel set" id="set-form">' +
        '<h2>행사</h2>' +
        '<label class="f">행사 이름<input class="in" name="title" maxlength="40" value="' + esc(s.title) + '"></label>' +
        '<h2>학번 규칙</h2>' +
        '<div class="row"><label class="f">최소 자릿수<input class="in" name="idMin" type="number" min="1" max="12" value="' + s.idMin + '"></label><label class="f">최대 자릿수<input class="in" name="idMax" type="number" min="1" max="12" value="' + s.idMax + '"></label></div>' +
        '<label class="chk"><input type="checkbox" name="requireEntry"' + (s.requireEntry ? ' checked' : '') + '> 입구에서 입장 등록한 학번만 게임에 참여할 수 있어요</label>' +
        '<label class="chk"><input type="checkbox" name="useRoster"' + (s.useRoster ? ' checked' : '') + '> 명단에 있는 학번만 받아요 (오타 방지, 아래 명단 필요)</label>' +
        '<h2>게임별 최대 점수</h2><p class="hint" style="margin:0">점수 입력 화면에서 이보다 큰 숫자는 저장되지 않아요(오타 방지). 비워두면 제한 없음.</p>' +
        '<div class="maxgrid">' + GAMES.map(function (g) { var m = s.maxScore[g.id]; return '<label><span><span class="dot" style="--c:' + g.color + '"></span>' + esc(g.name) + '</span><input class="in" type="number" min="0" name="max_' + g.id + '" value="' + (m > 0 ? m : '') + '" placeholder="제한 없음"></label>'; }).join('') + '</div>' +
        '<div><button class="btn primary" type="submit">설정 저장</button></div>' +
      '</form>' +
      '<form class="panel set adm-sec" id="roster-form">' +
        '<h2>학생 명단 <span class="hint">(현재 ' + rosterKeys.length + '명)</span></h2>' +
        '<p class="hint" style="margin:0">한 줄에 한 명, "학번 이름" 형식이에요. 엑셀에서 학번과 이름 두 칸을 복사해 붙여넣어도 돼요. 명단이 없어도 입구 키오스크에서 처음 등록할 때 이름을 받아요. 명단에 이름이 있으면 그 이름을 쓰고 이름 입력은 건너뛰어요.</p>' +
        '<textarea class="in" name="roster" spellcheck="false" placeholder="10101 김하늘&#10;10102 이바다">' + esc(rosterKeys.map(function (k) { return k + ' ' + C.nameOf(k); }).join('\n')) + '</textarea>' +
        '<div style="display:flex;gap:8px"><button class="btn primary" type="submit">명단 저장</button><button class="btn ghost" type="button" data-act="roster-clear">명단 비우기</button></div>' +
      '</form>' +
      '<form class="panel set adm-sec" id="pin-form">' +
        '<h2>비밀번호</h2>' +
        '<label class="f">부스 관리자 비밀번호 (점수 입력 화면, 키오스크 나가기)<input class="in" name="staff" type="password" inputmode="numeric" autocomplete="new-password" placeholder="바꿀 때만 입력"></label>' +
        '<label class="f">관리자 비밀번호 (이 화면)<input class="in" name="admin" type="password" inputmode="numeric" autocomplete="new-password" placeholder="바꿀 때만 입력"></label>' +
        '<p class="hint" style="margin:0">4자리 이상. 바꾸면 다른 기기에서도 새 비밀번호를 다시 입력해야 해요.</p>' +
        '<div><button class="btn primary" type="submit">비밀번호 바꾸기</button></div>' +
      '</form>';
  }
  function bindSettings() {
    $('#set-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var idMin = parseInt(f.idMin.value, 10), idMax = parseInt(f.idMax.value, 10);
      if (!(idMin >= 1 && idMin <= 12 && idMax >= idMin && idMax <= 12)) { toast('학번 자릿수를 확인하세요. (1~12, 최소 ≤ 최대)', 'err'); return; }
      if (f.useRoster.checked && !Object.keys(C.roster || {}).length) { toast('명단이 비어 있어요. 아래에 명단을 먼저 저장하세요.', 'err'); return; }
      var maxScore = {};
      GAMES.forEach(function (g) { var v = Number(f['max_' + g.id].value); if (v > 0) maxScore[g.id] = Math.round(v); });
      C.saveSettings({ title: f.title.value.trim() || '도전! 사곡 오락실', idMin: idMin, idMax: idMax, requireEntry: f.requireEntry.checked, useRoster: f.useRoster.checked, maxScore: maxScore })
        .then(function () { toast('설정을 저장했어요.'); $('.adm-brand').textContent = (f.title.value.trim() || '도전! 사곡 오락실') + ' 관리자'; })
        .catch(function (er) { toast(C.friendlyError(er), 'err'); });
    });
    $('#roster-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var lines = e.target.roster.value.split(/\r?\n/), out = {}, bad = [];
      lines.forEach(function (line, i) {
        line = line.trim();
        if (!line) return;
        var m = line.match(/^([0-9]+)[\s,\t]+(.+)$/) || line.match(/^([0-9]+)$/);
        if (!m) { bad.push(i + 1); return; }
        out[m[1]] = (m[2] || '').replace(/^[\s,]+|[\s,]+$/g, '') || m[1];
      });
      if (bad.length) { toast(bad.slice(0, 5).join(', ') + '번째 줄을 읽지 못했어요. "학번 이름" 형식인지 확인하세요.', 'err', 5000); return; }
      C.db.set('roster', Object.keys(out).length ? out : null).then(function () {
        toast('명단 ' + Object.keys(out).length + '명을 저장했어요.');
        $('#roster-form h2 .hint').textContent = '(현재 ' + Object.keys(out).length + '명)';
      }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
    });
    $('[data-act=roster-clear]').addEventListener('click', function () {
      modal({ title: '명단을 비울까요?', body: '"명단에 있는 학번만 받기"도 꺼져요.', confirm: '비우기', danger: true }).then(function (ok) {
        if (!ok) return;
        Promise.all([C.db.set('roster', null), C.saveSettings({ useRoster: false })]).then(function () {
          $('#roster-form textarea').value = ''; $('#set-form').useRoster.checked = false;
          $('#roster-form h2 .hint').textContent = '(현재 0명)';
          toast('명단을 비웠어요.');
        });
      });
    });
    $('#pin-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var staff = e.target.staff.value.trim(), admin = e.target.admin.value.trim(), patch = {};
      if (!staff && !admin) { toast('바꿀 비밀번호를 입력하세요.', 'err'); return; }
      if ((staff && staff.length < 4) || (admin && admin.length < 4)) { toast('비밀번호는 4자리 이상이에요.', 'err'); return; }
      if (staff) patch.staffPin = C.hashPin(staff);
      if (admin) patch.adminPin = C.hashPin(admin);
      C.saveSettings(patch).then(function () {
        if (patch.adminPin) try { sessionStorage.setItem('booth_admin_ok', patch.adminPin); } catch (er) {}
        if (patch.staffPin) ls('booth_staff_ok', patch.staffPin);
        e.target.reset();
        toast('비밀번호를 바꿨어요.');
      }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
    });
  }

  return { shell: shellSettings, bind: bindSettings };
};
})();
