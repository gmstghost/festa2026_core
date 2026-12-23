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

/* 축하 효과: 전광판에서 새 점수가 들어오면 이름 배너 + 꽃가루 */
/* 완료된 점수 중 새로 생기거나 바뀐 것만 골라냄. snap 이 null 이면 (첫 로딩) 기준만 잡음 */
function scoreSnap(scores) {
  var out = {};
  Object.keys(scores || {}).forEach(function (gid) {
    var gs = scores[gid] || {};
    Object.keys(gs).forEach(function (sid) {
      var x = gs[sid];
      if (x && x.status !== 'playing') out[gid + '/' + sid] = Number(x.score) || 0;
    });
  });
  return out;
}
function scoreChanges(snap, next) {
  if (!snap) return [];
  return Object.keys(next).filter(function (k) { return snap[k] !== next[k]; }).map(function (k) {
    var i = k.indexOf('/');
    return { gid: k.slice(0, i), sid: k.slice(i + 1), score: next[k] };
  });
}

var CONFETTI = ['#FFD83A', '#FF5C8A', '#2FD08A', '#FFFFFF', '#6FA8FF'];
function celebrator() {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var queue = [], busy = false, timer = null, raf = 0, parts = [], cv = null, ctx = null, alive = true;
  var wrap = document.createElement('div');
  wrap.className = 'cele';
  wrap.setAttribute('aria-live', 'polite');
  document.body.appendChild(wrap);
  if (!reduce) {
    cv = document.createElement('canvas');
    cv.className = 'cele-cv';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    ctx = cv.getContext('2d');
  }
  function burst(color) {
    if (!ctx) return;
    var w = cv.width = innerWidth, h = cv.height = innerHeight;
    var cols = CONFETTI.concat(color ? [color, color] : []);
    for (var side = 0; side < 2; side++) {
      for (var i = 0; i < 90; i++) {
        var a = (side ? -1 : 1) * (0.35 + Math.random() * 0.75), sp = h * (0.018 + Math.random() * 0.02);
        parts.push({ x: side ? w + 10 : -10, y: h * 0.85, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp * 1.15,
          s: h * (0.008 + Math.random() * 0.008), r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
          c: cols[(Math.random() * cols.length) | 0], life: 0 });
      }
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    var h = cv.height, g = h * 0.0006;
    ctx.clearRect(0, 0, cv.width, h);
    parts = parts.filter(function (p) {
      p.vy += g; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - p.life / 200);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2 * (1 + Math.abs(Math.sin(p.life / 6))));
      ctx.restore();
      return p.y < h + 40 && p.life < 200;
    });
    raf = parts.length && alive ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, cv.width, h);
  }
  function next() {
    if (!alive) return;
    var it = queue.shift();
    if (!it) { busy = false; wrap.innerHTML = ''; return; }
    busy = true;
    wrap.innerHTML = '<div class="cele-card' + (it.prize ? ' cele-prize' : '') + '" style="--c:' + esc(it.color || '#FFD83A') + '">' +
      '<div class="cele-game">' + esc(it.game || '') + '</div>' +
      '<div class="cele-who">' + esc(it.name || it.sid) + (it.name ? '<span class="num">' + esc(it.sid) + '</span>' : '') + '</div>' +
      (it.prize ? '<div class="cele-score">' + esc(it.title || '') + '<small>등급</small></div>'
        : '<div class="cele-score num">+' + App.fmtNum(it.score) + '<small>점</small></div>') +
      (it.sub ? '<div class="cele-sub">' + esc(it.sub) + '</div>' : '') + '</div>';
    burst(it.color);
    if (it.prize) setTimeout(function () { if (alive) burst(it.color); }, 600); // 등급 달성은 꽃가루 두 번
    timer = setTimeout(next, it.prize ? 4200 : queue.length ? 1800 : 3000);
  }
  later(function () {
    alive = false; clearTimeout(timer); if (raf) cancelAnimationFrame(raf);
    wrap.remove(); if (cv) cv.remove();
  });
  return {
    push: function (it) {
      queue.push(it);
      if (queue.length > 5) {
        /* 한꺼번에 몰리면 최근 5건만. 상품 등급 달성 알림은 남겨 둠 */
        var drop = queue.length - 5;
        queue = queue.filter(function (q) { if (drop > 0 && !q.prize) { drop--; return false; } return true; });
      }
      if (!busy) next();
    }
  };
}

App.toast = toast;
App.celebrator = celebrator;
App.scoreSnap = scoreSnap;
App.scoreChanges = scoreChanges;
App.modal = modal;
App.modalOpen = modalOpen;
App.mountConn = mountConn;
App.keypadHTML = keypadHTML;
App.keyFromEvent = keyFromEvent;
})();
