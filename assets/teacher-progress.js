// ครู: ความคืบหน้าทั้งห้อง และรายชื่อที่ควรติดตาม
(function () {
  var $ = khit.$, el = khit.el;
  var AWAY_DAYS = 7;

  function seen(d) { return d < 0 ? 'ยังไม่เคย' : d === 0 ? 'วันนี้' : d === 1 ? 'เมื่อวาน' : d + ' วันก่อน'; }
  var STATE = { done: 'ok', opened: 'wait', overdue: 'back', none: 'off' };
  function cellText(c) {
    if (c.state === 'done') return 'เสร็จ';
    if (c.state === 'overdue') return 'เลยกำหนด';
    if (c.state === 'opened') return 'เปิดแล้ว ' + c.done + '/' + c.count;
    return 'ยังไม่เปิด';
  }

  function behind(s) { return !!s.plan && s.plan.behind.length > 0; }
  function planText(p) { return !p ? 'ไม่มีแผน' : p.week < 1 ? 'ยังไม่เริ่ม' : 'สัปดาห์ ' + p.week + '/' + (p.weeks || '–'); }

  function stats(r, courseId) {
    var box = el('div', 'stats');
    [[r.students.length, 'นักเรียนในวิชา', ''], [r.students.filter(behind).length, 'ช้ากว่าแผน', ''],
      [r.waiting || 0, 'งานรอตรวจ', '#works/'], [r.pending || 0, 'รออนุมัติ', '#room/']].forEach(function (x) {
      var card = el(x[2] ? 'a' : 'div', 'card stat');
      if (x[2]) card.href = x[2] + courseId;
      card.append(el('b', '', String(x[0])), el('p', 'mut', x[1]));
      box.append(card);
    });
    return box;
  }

  function followUp(r, courseId) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'ควรติดตาม'));
    var list = r.students.filter(function (s) { return behind(s) || s.overdue.length || s.daysAway < 0 || s.daysAway >= AWAY_DAYS; });
    if (!list.length) { box.append(el('p', 'mut', 'ไม่มีใครช้ากว่าแผน ค้างงานเลยกำหนด หรือหายไปเกิน ' + AWAY_DAYS + ' วัน')); return box; }
    var home = new URL('student.html', location.href).href;
    list.forEach(function (s) {
      var why = [];
      if (behind(s)) why.push('ช้ากว่าแผน: ' + s.plan.behind.join(', '));
      if (s.overdue.length) why.push('งานเลยกำหนด: ' + s.overdue.join(', '));
      if (s.daysAway < 0) why.push('ยังไม่เคยเข้าระบบ');
      else if (s.daysAway >= AWAY_DAYS) why.push('ไม่เข้าระบบ ' + s.daysAway + ' วัน');
      var row = el('div', 'row'), who = el('div', 'who');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number), el('p', 'mut', why.join(' · ')));
      var copy = el('button', 'btn line small', 'คัดลอกข้อความเตือน');
      copy.type = 'button';
      copy.onclick = function () {
        var text = s.name + ' วิชา ' + r.course.title + '\n' +
          (s.overdue.length ? 'งานที่เลยกำหนดส่ง: ' + s.overdue.join(', ') + '\n' : behind(s) ? 'หน่วยที่ช้ากว่าแผน: ' + s.plan.behind.join(', ') + '\n' : 'ครูยังไม่เห็นว่าเข้าเรียนช่วงนี้\n') +
          'เข้าเรียนและส่งงานได้ที่ ' + home;
        var fail = function () { khit.toast('คัดลอกไม่ได้ในเบราว์เซอร์นี้', true); };
        if (!navigator.clipboard) return fail();
        navigator.clipboard.writeText(text).then(function () { khit.toast('คัดลอกแล้ว'); }, fail);
      };
      row.append(who, copy);
      box.append(row);
    });
    return box;
  }

  function table(r) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'นักเรียน ' + r.students.length + ' คน'));
    if (!r.students.length) { box.append(el('p', 'mut', 'ยังไม่มีนักเรียนในห้อง')); return box; }
    var wrap = el('div', 'tablewrap'), t = el('table'), head = el('tr');
    var cols = ['นักเรียน', 'แผน', 'เรียนแล้ว', 'ส่งงาน', 'เข้าล่าสุด'];
    cols.forEach(function (h) { head.append(el('th', '', h)); });
    r.units.forEach(function (u, i) { var th = el('th', '', 'หน่วย ' + (i + 1)); th.title = u.title; head.append(th); });
    t.append(head);
    r.students.forEach(function (s) {
      var tr = el('tr'), who = el('td');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number));
      var plan = el('td', '', planText(s.plan));
      if (behind(s)) plan.append(el('p', 'mut', 'ตามแผนควรได้ ' + s.plan.expected + '%'), el('span', 'chip back', 'ช้ากว่าแผน'));
      tr.append(who, plan, el('td', '', s.percent + '%'), el('td', '', s.sent + '/' + r.works), el('td', '', seen(s.daysAway)));
      s.cells.forEach(function (c) {
        var td = el('td');
        td.append(c.state === 'empty' ? document.createTextNode('–') : el('span', 'chip ' + STATE[c.state], cellText(c)));
        tr.append(td);
      });
      t.append(tr);
    });
    wrap.append(t); box.append(el('p', 'mut narrow', 'เลื่อนตารางไปทางขวาเพื่อดูรายหน่วย'), wrap);
    if (r.units.length) box.append(el('p', 'mut', r.units.map(function (u, i) { return 'หน่วย ' + (i + 1) + ' ' + u.title; }).join(' · ')));
    return box;
  }

  khit.showProgress = function (courseId) {
    var want = location.hash;
    $('content').replaceChildren(el('div', 'sk'));
    khit.api('progress', { courseId: courseId }).then(function (r) {
      if (location.hash !== want) return;
      if (!r.ok) return $('content').replaceChildren(el('p', 'mut', r.error));
      var head = el('section', 'card course');
      head.style.borderLeftColor = r.course.color;
      head.append(el('h2', '', 'ภาพรวม · ' + r.course.title));
      $('content').replaceChildren(head, stats(r, courseId), followUp(r, courseId), table(r));
    });
  };
})();
