// ครู: ความคืบหน้าทั้งห้อง และรายชื่อที่ควรติดตาม
(function () {
  var $ = khit.$, el = khit.el;
  var AWAY_DAYS = 7;

  function link(cls, text, href) { var a = el('a', cls, text); a.href = href; return a; }
  function seen(d) { return d < 0 ? 'ยังไม่เคย' : d === 0 ? 'วันนี้' : d === 1 ? 'เมื่อวาน' : d + ' วันก่อน'; }
  var STATE = { done: 'ok', opened: 'wait', overdue: 'back', none: 'off' };
  function cellText(c) {
    if (c.state === 'done') return 'เสร็จ';
    if (c.state === 'overdue') return 'เลยกำหนด';
    if (c.state === 'opened') return 'เปิดแล้ว ' + c.done + '/' + c.count;
    return 'ยังไม่เปิด';
  }

  function followUp(r, courseId) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'ควรติดตาม'));
    var list = r.students.filter(function (s) { return s.overdue.length || s.daysAway < 0 || s.daysAway >= AWAY_DAYS; });
    if (!list.length) { box.append(el('p', 'mut', 'ไม่มีใครค้างงานเลยกำหนดหรือหายไปเกิน ' + AWAY_DAYS + ' วัน')); return box; }
    var home = new URL('student.html', location.href).href;
    list.forEach(function (s) {
      var why = [];
      if (s.overdue.length) why.push('งานเลยกำหนด: ' + s.overdue.join(', '));
      if (s.daysAway < 0) why.push('ยังไม่เคยเข้าระบบ');
      else if (s.daysAway >= AWAY_DAYS) why.push('ไม่เข้าระบบ ' + s.daysAway + ' วัน');
      var row = el('div', 'row'), who = el('div', 'who');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number), el('p', 'mut', why.join(' · ')));
      var copy = el('button', 'btn line small', 'คัดลอกข้อความเตือน');
      copy.type = 'button';
      copy.onclick = function () {
        var text = s.name + ' วิชา ' + r.course.title + '\n' +
          (s.overdue.length ? 'งานที่เลยกำหนดส่ง: ' + s.overdue.join(', ') + '\n' : 'ครูยังไม่เห็นว่าเข้าเรียนช่วงนี้\n') +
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
    var cols = ['นักเรียน', 'เรียนแล้ว', 'ส่งงาน', 'เข้าล่าสุด'];
    cols.forEach(function (h) { head.append(el('th', '', h)); });
    r.units.forEach(function (u, i) { var th = el('th', '', 'หน่วย ' + (i + 1)); th.title = u.title; head.append(th); });
    t.append(head);
    r.students.forEach(function (s) {
      var tr = el('tr'), who = el('td');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number));
      tr.append(who, el('td', '', s.percent + '%'), el('td', '', s.sent + '/' + r.works), el('td', '', seen(s.daysAway)));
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
      var back = link('btn line', 'กลับไปตั้งค่าห้อง', '#room/' + courseId);
      if (!r.ok) return $('content').replaceChildren(back, el('p', 'mut', r.error));
      var head = el('section', 'card course');
      head.style.borderLeftColor = r.course.color;
      head.append(el('h2', '', 'ความคืบหน้า · ' + r.course.title));
      $('content').replaceChildren(back, head, table(r), followUp(r, courseId));
    });
  };
})();
