// ครู: แฟ้มหลักฐานการเรียนรายคน (พิมพ์หรือบันทึกเป็น PDF ได้)
(function () {
  var $ = khit.$, el = khit.el;
  var STATUS = { submitted: ['ส่งแล้ว รอตรวจ', 'wait'], graded: ['ตรวจแล้ว', 'ok'], returned: ['ส่งกลับให้แก้', 'back'], doing: ['กำลังทำ', 'wait'], none: ['ยังไม่ส่ง', 'off'] };

  function when(ms) {
    if (ms === '' || ms === undefined) return '';
    var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return khit.thaiWhen(d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()));
  }
  function fact(box, label, value) { if (value !== '' && value !== undefined) box.append(el('p', '', label + ': ' + value)); }

  // โหลดภาพผลงานทีละภาพ ไม่ให้เซิร์ฟเวอร์รับคำขอพร้อมกันมากเกินไป
  function loadPhotos(list, token) {
    var queue = list.slice();
    function next() {
      if (!queue.length || token.stop) return;
      var q = queue.shift();
      khit.api('photo', { subId: q.subId, index: q.index }).then(function (r) {
        if (r.ok && !token.stop) {
          var img = el('img', 'evphoto');
          img.alt = 'ภาพผลงาน ' + (q.index + 1) + ' ของ ' + q.title;
          img.src = 'data:image/jpeg;base64,' + r.data;
          q.box.append(img);
        }
        next();
      });
    }
    next(); next();
  }

  khit.showEvidence = function (courseId, enrollId) {
    var box = $('content');
    box.replaceChildren(el('div', 'sk'));
    khit.api('evidenceFile', { courseId: courseId, enrollId: enrollId }).then(function (r) {
      if (location.hash !== '#evidence/' + courseId + '/' + enrollId) return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      var token = { stop: false };
      window.addEventListener('hashchange', function stop() { token.stop = true; window.removeEventListener('hashchange', stop); });
      var page = el('div', 'stack evidence');
      var head = el('div', 'head noprint');
      head.append(el('h1', '', 'แฟ้มหลักฐานการเรียน'), khit.link('btn line small', 'กลับ', '#room/' + courseId + '/' + enrollId));
      var tools = el('div', 'formrow noprint'), photoBox = el('label', 'check'), tick = el('input'), print = el('button', 'btn', 'พิมพ์ / บันทึก PDF');
      tick.type = 'checkbox'; print.type = 'button';
      photoBox.append(tick, document.createTextNode('รวมรูปภาพผลงาน (โหลดนานขึ้น)'));
      print.onclick = function () { window.print(); };
      tools.append(photoBox, print);

      var top = el('section', 'card');
      top.append(el('h2', '', r.student.name));
      fact(top, 'เลขประจำตัว', r.student.studentId);
      fact(top, 'ชั้น/ห้อง', r.student.classRoom + ' เลขที่ ' + r.student.number);
      fact(top, 'วิชา', r.course.title + (r.course.code ? ' (' + r.course.code + ')' : ''));
      fact(top, 'ภาคเรียน', r.course.term);
      fact(top, 'ครูผู้สอน', r.course.teacherName);
      if (r.result) {
        fact(top, 'คะแนนรวมถ้านับทุกงาน', r.result.total === null ? '–' : r.result.total + '%');
        fact(top, 'ผล' + (r.announced ? '' : ' (ยังไม่ประกาศ)'), r.result.result);
        if (r.result.criteria) fact(top, 'เกณฑ์จบวิชา', r.result.criteria.pass ? 'ผ่านครบ' : 'ยังไม่ผ่าน: ' + r.result.criteria.checks.filter(function (x) { return !x.ok; }).map(function (x) { return x.label; }).join(', '));
      }
      fact(top, 'พิมพ์เมื่อ', khit.thaiDate(khit.today()));
      page.append(head, tools, top);

      var photos = [];
      r.works.forEach(function (w) {
        var card = el('section', 'card evwork'), line = el('div', 'line2'), st = STATUS[(w.sub && w.sub.status) || 'none'] || STATUS.none;
        line.append(el('b', '', w.title), khit.chip(st));
        card.append(line);
        fact(card, 'ประเภท', w.mode === 'quiz' ? 'แบบทดสอบ' : w.mode === 'manual' ? 'กรอกคะแนนโดยครู' : 'ใบงาน');
        fact(card, 'หมวดคะแนน', w.counted === false ? 'ไม่นับคะแนน' : w.category);
        if (w.sub) {
          fact(card, 'ส่งเมื่อ', when(w.sub.submittedAt) + (w.sub.isLate ? ' (ส่งช้า)' : ''));
          if (w.sub.status === 'graded') fact(card, 'คะแนน', w.sub.score + ' / ' + w.maxScore);
          if (w.sub.feedback) fact(card, 'ข้อความจากครู', w.sub.feedback);
          if (w.sub.note) fact(card, 'ข้อความถึงครู', w.sub.note);
        } else if (w.mode === 'manual') fact(card, 'คะแนนเต็ม', w.maxScore);
        else fact(card, 'คะแนนเต็ม', w.maxScore);
        if (w.blocks && w.answers) card.append.apply(card, khit.answerView(w.blocks, w.answers, w.sub));
        if (w.sub && w.sub.photoCount) {
          var pbox = el('div', 'evphotos');
          card.append(pbox);
          for (var i = 0; i < w.sub.photoCount; i++) photos.push({ subId: w.sub.subId, index: i, box: pbox, title: w.title });
        }
        page.append(card);
      });
      if (!r.works.length) page.append(el('p', 'mut', 'วิชานี้ยังไม่มีงานที่เผยแพร่'));
      tick.onchange = function () {
        if (!tick.checked) return;
        tick.disabled = true;
        loadPhotos(photos, token);
      };
      box.replaceChildren(page);
    });
  };
})();
