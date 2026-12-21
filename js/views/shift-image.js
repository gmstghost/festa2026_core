/* 운영 시간표 이미지: 화면과 같은 색으로 캔버스에 그려 PNG로 만듦 */
(function () {
'use strict';
var App = window.BoothApp, C = App.core;

/* o: { withTel: 연락처 넣기, contacts, people: 배열, slotOf(사람), timeText(타임), colors, labels: [배정 전, 1타임, 2타임] }
   PNG Blob 을 돌려주는 Promise */
function drawShiftImage(o) {
  var contacts = o.contacts, people = o.people, slotOf = o.slotOf, timeText = o.timeText;
  var W = 1600, M = 60, GAP = 40, CW = (W - M * 2 - GAP) / 2, ROW = 76, STEP = 88, HEAD = 190;
  var DISP = '"Black Han Sans","Malgun Gothic",sans-serif', BODY = '"Pretendard Variable",Pretendard,"Malgun Gothic","Apple SD Gothic Neo",sans-serif';
  var title = C.settings.title + ' 운영 시간표';
  var cols = [1, 2].map(function (n) { return people.filter(function (p) { return slotOf(p) === n; }); });
  var all = title + '타임명프로그램 총괄 · AS 담당자아직 배정된 사람이 없어요시간 미정0123456789~:-' + contacts.concat(people).map(function (x) { return x.name; }).join('');
  var fonts = document.fonts ? Promise.all([document.fonts.load('400 60px "Black Han Sans"', all), document.fonts.load('800 30px "Pretendard Variable"', all)]).catch(function () {}) : Promise.resolve();
  var limit = new Promise(function (r) { setTimeout(r, 4000); });   // 글꼴을 못 받아도 기본 글꼴로 저장
  return Promise.race([fonts, limit]).then(function () {
    var rows = Math.max(1, Math.ceil(Math.max(cols[0].length, cols[1].length) / 2));
    var top = 170, contactH = contacts.length ? 84 + contacts.length * 60 : 0;
    var colY = top + (contactH ? contactH + GAP : 0), colH = HEAD + rows * STEP + 24;
    var cv = document.createElement('canvas'), x = cv.getContext('2d');
    cv.width = W; cv.height = colY + colH + M;
    function box(l, t, w, h, r, color) {
      x.fillStyle = color; x.beginPath();
      x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r);
      x.closePath(); x.fill();
    }
    function text(str, l, t, font, color, align, max) { x.font = font; x.fillStyle = color; x.textAlign = align || 'left'; x.textBaseline = 'middle'; x.fillText(str, l, t, max); }
    x.fillStyle = '#2238D6'; x.fillRect(0, 0, W, cv.height);
    text(title, M, 96, '400 76px ' + DISP, '#fff', 'left', W - M * 2);
    if (contactH) {
      box(M, top, W - M * 2, contactH, 24, '#1A2CB0');
      text('프로그램 총괄 · AS 담당자', M + 32, top + 42, '700 28px ' + BODY, 'rgba(255,255,255,.8)');
      contacts.forEach(function (c, i) {
        var y = top + 96 + i * 60;
        text(c.name, M + 32, y, '800 38px ' + BODY, '#fff', 'left', 700);
        if (o.withTel) text(c.phone, W - M - 32, y, '800 38px ' + BODY, '#FFD83A', 'right', 600);
      });
    }
    cols.forEach(function (ps, i) {
      var l = M + i * (CW + GAP), cell = (CW - 48 - 12) / 2;
      box(l, colY, CW, colH, 24, o.colors[i + 1]);
      box(l, colY + 14, CW, colH - 14, 20, '#1A2CB0');
      text(o.labels[i + 1], l + 32, colY + 72, '400 58px ' + DISP, '#fff');
      text(ps.length + '명', l + CW - 32, colY + 74, '700 32px ' + BODY, 'rgba(255,255,255,.8)', 'right');
      text(timeText(i + 1) || '시간 미정', l + 32, colY + 138, '800 38px ' + BODY, '#FFD83A');
      if (!ps.length) text('아직 배정된 사람이 없어요', l + CW / 2, colY + HEAD + ROW / 2, '600 28px ' + BODY, 'rgba(255,255,255,.7)', 'center');
      ps.forEach(function (p, k) {
        var cl = l + 24 + (k % 2) * (cell + 12), ct = colY + HEAD + Math.floor(k / 2) * STEP;
        box(cl, ct, cell, ROW, 16, '#3447BB');
        text(p.name, cl + 24, ct + ROW / 2 + 1, '800 34px ' + BODY, '#fff', 'left', cell - 48);
      });
    });
    return new Promise(function (resolve, reject) { cv.toBlob(function (b) { if (b) resolve(b); else reject(new Error('이미지를 만들지 못했어요.')); }, 'image/png'); });
  });
}

App.drawShiftImage = drawShiftImage;
})();
