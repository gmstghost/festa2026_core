/* 관리자 탭: 학생 조회 */
(function () {
'use strict';
var App = window.BoothApp, C = App.core, GAMES = App.games;
var esc = App.esc, fmtDT = App.fmtDT, fmtNum = App.fmtNum, $ = App.$, toast = App.toast, modal = App.modal;

App.adminTabs.student = function (ctx) {
  var st = ctx.st, live = ctx.live;

  function shellStudent() {
    return '<form class="toolbar" id="stu-form"><input class="in" id="stu-q" inputmode="numeric" placeholder="학번" aria-label="학번" value="' + esc(st.sid) + '" style="width:180px"><button class="btn primary" type="submit">조회</button>' +
      '<span class="hint">점수 수정, 삭제(재도전 허용), 입장 처리를 여기서 해요.</span></form><div id="stu-live"></div>';
  }
  function bindStudent() {
    $('#stu-form').addEventListener('submit', function (e) {
      e.preventDefault();
      st.sid = $('#stu-q').value.trim();
      try { sessionStorage.setItem('booth_admin_sid', st.sid); } catch (er) {}
      st.dirty = false; live();
    });
    $('#stu-live').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var sid = st.sid, act = b.dataset.act, tr = b.closest('tr'), gid = tr && tr.dataset.game, g = gid && C.game(gid);
      if (act === 'save') {
        var inp = $('input', tr), v = inp.value.trim();
        if (!/^[0-9]+$/.test(v)) { toast('점수는 0 이상의 숫자로 입력하세요.', 'err'); inp.focus(); return; }
        C.adminSetScore(gid, sid, Number(v)).then(function () { st.dirty = false; toast(sid + ' ' + g.name + ' ' + v + '점으로 저장했어요.'); live(); }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
      } else if (act === 'del') {
        modal({ title: g.name + ' 기록을 지울까요?', body: esc(sid + '의 ' + g.name + ' 기록을 지우면 이 학생은 이 게임을 다시 할 수 있어요.'), confirm: '지우기', danger: true }).then(function (ok) {
          if (!ok) return;
          C.adminRemoveScore(gid, sid).then(function () { toast('지웠어요. 다시 참여할 수 있어요.'); }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
        });
      } else if (act === 'enter') {
        var rosterName = C.nameOf(sid);
        var askName = rosterName ? Promise.resolve(rosterName) : modal({ title: sid + ' 입장 처리', body: '순위표에 나올 이름을 입력하세요.', input: { placeholder: '이름', label: '이름' }, confirm: '입장 처리', validate: function (v) { var r = C.validateName(v); return r.ok ? '' : r.msg; } });
        askName.then(function (nm) {
          if (nm === null) return;
          C.adminSetEntry(sid, true, null, nm).then(function () { toast(sid + ' 입장 처리했어요.'); }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
        });
      } else if (act === 'rename') {
        modal({ title: sid + ' 이름 고치기', body: '순위표와 전광판에 나오는 이름이 바뀌어요.', input: { placeholder: '이름', label: '이름' }, confirm: '저장', validate: function (v) { var r = C.validateName(v); return r.ok ? '' : r.msg; } }).then(function (nm) {
          if (nm === null) return;
          C.adminSetName(sid, nm).then(function (r) { toast(r.ok ? sid + ' 이름을 ' + r.name + '(으)로 바꿨어요.' : r.msg, r.ok ? '' : 'err'); }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
        });
      } else if (act === 'unenter') {
        modal({ title: '입장 기록을 지울까요?', body: '게임 점수는 그대로 남아요.', confirm: '지우기', danger: true }).then(function (ok) {
          if (ok) C.adminSetEntry(sid, false).then(function () { toast('입장 기록을 지웠어요.'); }).catch(function (er) { toast(C.friendlyError(er), 'err'); });
        });
      }
    });
    $('#stu-live').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('tr input')) { e.preventDefault(); var b = $('[data-act=save]', e.target.closest('tr')); if (b) b.click(); }
    });
  }
  function liveStudent() {
    var box = $('#stu-live'), sid = st.sid;
    if (!sid) { box.innerHTML = '<div class="panel note-empty">학번을 입력하면 입장 기록과 게임별 점수를 보여줘요.</div>'; return; }
    if (!/^[0-9]+$/.test(sid)) { box.innerHTML = '<div class="panel note-empty">학번은 숫자만 입력하세요.</div>'; return; }
    var p = st.players[sid], name = C.nameOf(sid, p), total = 0, played = 0;
    var v = C.validateId(sid);
    var rows = GAMES.map(function (g) {
      var x = (st.scores[g.id] || {})[sid];
      if (x && x.status !== 'playing') { total += Number(x.score) || 0; played++; }
      var stateText = !x ? '참여 전' : x.status === 'playing' ? '진행 중' : x.edited ? '관리자 수정' : '완료';
      return '<tr data-game="' + g.id + '"><td><span class="dot" style="--c:' + g.color + '"></span>' + esc(g.name) + '</td>' +
        '<td class="r tot">' + (!x ? '<span class="none">-</span>' : x.status === 'playing' ? '<span class="playing">-</span>' : fmtNum(x.score)) + '</td>' +
        '<td>' + stateText + '</td><td class="num">' + (x ? fmtDT(x.at) : '') + '</td><td>' + (x ? esc(x.by || '') : '') + '</td>' +
        '<td><span class="edit"><input class="in small" inputmode="numeric" placeholder="점수" aria-label="' + esc(g.name) + ' 새 점수"><button type="button" class="btn small" data-act="save">저장</button>' +
        (x ? '<button type="button" class="btn small ghost" data-act="del">' + (x.status === 'playing' ? '시도 취소' : '삭제') + '</button>' : '') + '</span></td></tr>';
    }).join('');
    box.innerHTML =
      (!v.ok ? '<p class="warn">' + esc(v.msg) + '</p>' : '') +
      '<div class="panel">' +
        '<div class="stu-head"><div><h2>' + (name ? esc(name) + ' ' : '') + '<span class="num">' + esc(sid) + '</span></h2><p>' + (p ? '입장 ' + fmtDT(p.at) + (p.by ? ' (' + esc(p.by) + ')' : '') : '입장 등록 안 됨') + '</p></div>' +
        '<div class="stu-total">총점<strong class="num">' + fmtNum(total) + '</strong>' + played + ' / ' + GAMES.length + ' 게임</div></div>' +
        '<div class="stu-actions">' + (p ? (C.nameOf(sid) ? '' : '<button type="button" class="btn ghost small" data-act="rename">이름 고치기</button>') + '<button type="button" class="btn ghost small" data-act="unenter">입장 기록 지우기</button>' : '<button type="button" class="btn primary small" data-act="enter">입장 처리</button>') + '</div>' +
        '<div class="tablewrap"><table class="t"><thead><tr><th>게임</th><th class="r">점수</th><th>상태</th><th>기록 시각</th><th>입력 기기</th><th>고치기</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<p class="hint">기록을 지우면 그 게임을 다시 할 수 있어요. 모든 변경은 기록 탭에 남아요.</p>' +
      '</div>';
  }

  return { shell: shellStudent, bind: bindStudent, live: liveStudent };
};
})();
