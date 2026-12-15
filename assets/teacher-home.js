// หน้าแรกครู: สิ่งที่ต้องทำรวมทุกวิชา
(function () {
  var $ = khit.$, el = khit.el, link = khit.link;

  // 'ส่งในอีก n วัน' นับตามวันไทย (teacher ไม่ได้โหลดไฟล์ของนักเรียน)
  function dueText(dueAt) {
    var n = Math.round((Date.parse(String(dueAt).slice(0, 10)) - Date.parse(khit.today())) / 86400000);
    return n < 0 ? 'เลยกำหนด' : n === 0 ? 'ส่งวันนี้' : n === 1 ? 'ส่งพรุ่งนี้' : 'ส่งใน ' + n + ' วัน';
  }
  function dot(color) { var d = el('i', 'cdot'); d.style.background = color; return d; }
  function card(cls, title) { var b = el('section', 'card list ' + cls); b.append(el('h2', '', title)); return b; }
  function line(who, sub, color) {
    var row = el('div', 'row'), w = el('span', 'who');
    w.append(el('b', '', who), el('p', 'mut', sub));
    row.append(dot(color), w);
    return row;
  }

  function queue(r) {
    var box = card('queue', 'รอตรวจ');
    r.queue.forEach(function (q) {
      var row = line(q.name + ' · ' + q.title, q.courseTitle, q.color);
      row.append(link('btn small', 'ตรวจ', '#work/' + q.courseId + '/' + q.workId + '/' + q.enrollId));
      box.append(row);
    });
    if (r.waiting > r.queue.length) box.append(el('p', 'mut', 'และอีก ' + (r.waiting - r.queue.length) + ' ชิ้น เปิดดูที่แท็บงานของแต่ละวิชา'));
    return box;
  }
  function messages(r) {
    var box = card('msgs', 'ข้อความจากนักเรียน');
    r.msgs.forEach(function (m) {
      var row = line(m.name + ' · ' + m.title, m.courseTitle + ' · ' + m.count + ' ข้อความใหม่', m.color);
      row.append(link('btn small', 'อ่านและตอบ', '#chat/' + m.courseId + '/' + m.workId + '/' + m.enrollId));
      box.append(row);
    });
    return box;
  }
  function follow(r) {
    var box = card('follow', 'ต้องตามก่อน');
    r.follow.forEach(function (f) {
      var bits = [];
      if (f.overdue) bits.push('ค้างงาน ' + f.overdue);
      if (f.behind) bits.push('ช้ากว่าแผน ' + f.behind + ' หน่วย');
      if (f.daysAway >= 7) bits.push('หายไป ' + f.daysAway + ' วัน'); else if (f.daysAway < 0) bits.push('ยังไม่เคยเข้า');
      var row = line(f.name, f.courseTitle + ' · ' + f.classRoom + ' เลขที่ ' + f.number + ' · ' + bits.join(' · '), f.color);
      row.append(link('btn line small', 'ดูแผน', '#room/' + f.courseId + '/' + f.enrollId));
      box.append(row);
    });
    if (r.followTotal > r.follow.length) box.append(el('p', 'mut', 'และอีก ' + (r.followTotal - r.follow.length) + ' คน ดูรายวิชาที่ภาพรวม'));
    return box;
  }
  function pending(r) {
    var box = card('', 'คำขอเข้าเรียน');
    r.pending.forEach(function (p) {
      var row = line(p.courseTitle, 'รออนุมัติ ' + p.count + ' คน', p.color);
      row.append(link('btn small', 'พิจารณา', '#room/' + p.courseId));
      box.append(row);
    });
    return box;
  }
  function soon(r) {
    var box = card('', 'งานใกล้ครบกำหนด');
    r.soon.forEach(function (s) {
      var row = line(s.title, s.courseTitle + ' · ยังไม่ส่ง ' + s.missing + ' คน', s.color);
      row.append(khit.chip([dueText(s.dueAt), 'wait']));
      box.append(row);
    });
    return box;
  }

  function extensions(r, reload) {
    var box = card('', 'คำขอเลื่อนกำหนดส่ง');
    r.ext.forEach(function (x) {
      var row = line(x.name + ' · ' + x.title, x.courseTitle + ' · เดิม ' + khit.thaiDate(x.oldDue) + ' ขอเลื่อนเป็น ' + khit.thaiDate(x.newDue) + ' · เหตุผล: ' + x.reason, x.color);
      var acts = el('div', 'acts');
      [['อนุมัติ', true, 'btn small'], ['ไม่อนุมัติ', false, 'btn line small']].forEach(function (a) {
        var b = el('button', a[2], a[0]); b.type = 'button';
        b.onclick = function () {
          b.disabled = true;
          khit.api('decideExtension', { courseId: x.courseId, extId: x.extId, approve: a[1] }).then(function (res) {
            if (!res.ok) { b.disabled = false; return khit.toast(res.error, true); }
            khit.toast(a[1] ? 'อนุมัติแล้ว' : 'ตอบแล้ว');
            reload();
          });
        };
        acts.append(b);
      });
      row.append(acts);
      box.append(row);
    });
    return box;
  }

  function meets(r) {
    var box = card('', 'นัดหมายที่จะถึง');
    r.meets.forEach(function (m) {
      var row = line(m.title, m.courseTitle + ' · ' + khit.thaiWhen(m.liveAt), m.color);
      row.append(link('btn line small', 'เปิด', '#content/' + m.courseId));
      box.append(row);
    });
    return box;
  }

  khit.showBoard = function () {
    var box = $('board');
    khit.api('teacherHome').then(function (r) {
      if (!r.ok) { box.replaceChildren(); return; }
      var cards = [];
      if (r.ext && r.ext.length) cards.push(extensions(r, khit.showBoard));
      if (r.msgs && r.msgs.length) cards.push(messages(r));
      if (r.queue.length) cards.push(queue(r));
      if (r.follow.length) cards.push(follow(r));
      if (r.pending.length) cards.push(pending(r));
      if (r.meets.length) cards.push(meets(r));
      if (r.soon.length) cards.push(soon(r));
      if (!cards.length) { box.replaceChildren(); return; }
      var head = el('h2', 'plain', 'ต้องทำวันนี้'), grid = el('div', 'cgrid wideboard');
      grid.append.apply(grid, cards);
      box.replaceChildren(head, grid);
    });
  };
})();
