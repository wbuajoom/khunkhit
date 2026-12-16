// ครู: ภาพรวมของวิชา (ตัวเลขสรุป คนที่ต้องตาม งานรอตรวจ และความก้าวหน้าเทียบแผน)
(function () {
  var $ = khit.$, el = khit.el, link = khit.link;
  var AWAY_DAYS = 7;

  function seen(d) { return d < 0 ? 'ยังไม่เคย' : d === 0 ? 'วันนี้' : d === 1 ? 'เมื่อวาน' : d + ' วันก่อน'; }
  var STATE = { done: 'ok', opened: '', overdue: 'back', none: 'off' };
  function cellText(c) {
    if (c.state === 'done') return 'เสร็จ';
    if (c.state === 'overdue') return 'เลยกำหนด';
    if (c.state === 'opened') return 'เปิดแล้ว ' + c.done + '/' + c.count;
    return 'ยังไม่เปิด';
  }
  function behind(s) { return !!s.plan && s.plan.behind.length > 0; }
  function planText(p) { return !p ? 'ไม่มีแผน' : p.week < 1 ? 'ยังไม่เริ่ม' : 'สัปดาห์ ' + p.week + '/' + (p.weeks || '–'); }
  function cell(label, text) { var td = el('td', '', text); td.dataset.l = label; return td; }
  function row(labels) { var tr = el('tr', 'th'); labels.forEach(function (h) { tr.append(el('th', '', h)); }); return tr; }

  function stats(r, courseId) {
    var box = el('div', 'stats');
    [[r.students.length, 'นักเรียนในวิชา', '#room/', 'green'], [r.students.filter(behind).length, 'ช้ากว่าแผน', '', 'red'],
      [r.waiting || 0, 'งานรอตรวจ', '#works/', 'amber'], [r.pending || 0, 'รออนุมัติ', '#room/', '']].forEach(function (x) {
      var card = el(x[2] ? 'a' : 'div', 'card stat ' + x[3]);
      if (x[2]) card.href = x[2] + courseId;
      card.append(el('b', '', String(x[0])), el('p', 'mut', x[1]));
      box.append(card);
    });
    return box;
  }

  function reminder(r, s) {
    var b = el('button', 'btn line small', 'คัดลอกข้อความเตือน');
    b.type = 'button';
    b.onclick = function () {
      var text = s.name + ' วิชา ' + r.course.title + '\n' +
        (s.overdue.length ? 'งานที่เลยกำหนดส่ง: ' + s.overdue.join(', ') + '\n' : behind(s) ? 'หน่วยที่ช้ากว่าแผน: ' + s.plan.behind.join(', ') + '\n' : 'ครูยังไม่เห็นว่าเข้าเรียนช่วงนี้\n') +
        'เข้าเรียนและส่งงานได้ที่ ' + new URL('student.html', location.href).href;
      var fail = function () { khit.toast('คัดลอกไม่ได้ในเบราว์เซอร์นี้', true); };
      if (!navigator.clipboard) return fail();
      navigator.clipboard.writeText(text).then(function () { khit.toast('คัดลอกแล้ว'); }, fail);
    };
    return b;
  }

  function followUp(r, courseId) {
    var box = el('section', 'card follow');
    box.append(el('h2', '', 'ต้องตามก่อน'));
    var list = r.students.filter(function (s) { return behind(s) || s.overdue.length || s.daysAway < 0 || s.daysAway >= AWAY_DAYS; });
    if (!list.length) { box.append(el('p', 'mut', 'ไม่มีใครช้ากว่าแผน ค้างงานเลยกำหนด หรือหายไปเกิน ' + AWAY_DAYS + ' วัน')); return box; }
    var t = el('table', 'stack-sm');
    t.append(row(['นักเรียน', 'แผน', 'เข้าล่าสุด', 'สิ่งที่ค้าง', '']));
    list.forEach(function (s) {
      var tr = el('tr'), who = el('td'), owe = [], last = el('td'), acts = el('div', 'acts');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number));
      if (s.overdue.length) owe.push('งาน ' + s.overdue.length + ' ชิ้น');
      if (behind(s)) owe.push('หน่วย ' + s.plan.behind.length + ' หน่วย');
      var what = cell('สิ่งที่ค้าง', owe.join(' · ') || '–');
      what.title = s.overdue.concat(s.plan ? s.plan.behind : []).join(', ');
      if (s.enrollId) acts.append(link('btn line small', 'ดูแผน', '#room/' + courseId + '/' + s.enrollId));
      acts.append(reminder(r, s));
      last.append(acts);
      tr.append(who, cell('แผน', planText(s.plan)), cell('เข้าล่าสุด', seen(s.daysAway)), what, last);
      t.append(tr);
    });
    var wrap = el('div', 'tablewrap'); wrap.append(t); box.append(wrap);
    return box;
  }

  function queueCard(r, courseId) {
    var box = el('section', 'card list queue');
    box.append(el('h2', '', 'รอตรวจ'));
    var list = r.queue || [];
    if (!list.length) box.append(el('p', 'mut', r.waiting ? 'ดูได้ที่แท็บงาน' : 'ไม่มีงานรอตรวจ'));
    list.forEach(function (q) {
      var line = el('div', 'row');
      line.append(el('span', 'who', q.name + ' · ' + q.title), link('btn small', 'ตรวจ', '#work/' + courseId + '/' + q.workId + '/' + q.enrollId));
      box.append(line);
    });
    if (r.waiting > list.length && list.length) box.append(link('btn line small', 'ดูทั้งหมด ' + r.waiting + ' ชิ้น', '#works/' + courseId));
    return box;
  }

  function pace(r) {
    var list = r.students.filter(function (s) { return s.plan; });
    if (!list.length) return null;
    var box = el('section', 'card'), grid = el('div', 'bars');
    box.append(el('h2', '', 'ความก้าวหน้าเทียบกับแผน'), grid);
    list.forEach(function (s) {
      var bar = khit.bar(s.percent);
      if (behind(s)) bar.classList.add('red');
      grid.append(el('span', '', s.name), bar, el('span', 'mut', 'ทำแล้ว ' + s.percent + '% · ตามแผน ' + s.plan.expected + '%'));
    });
    return box;
  }

  function table(r) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'รายหน่วยของนักเรียน ' + r.students.length + ' คน'));
    if (!r.students.length) { box.append(el('p', 'mut', 'ยังไม่มีนักเรียนในห้อง')); return box; }
    var wrap = el('div', 'tablewrap'), t = el('table', 'stack-sm'), head = row(['นักเรียน', 'ส่งงาน', 'เข้าล่าสุด']);
    r.units.forEach(function (u, i) { var th = el('th', '', 'หน่วย ' + (i + 1)); th.title = u.title; head.append(th); });
    t.append(head);
    r.students.forEach(function (s) {
      var tr = el('tr'), who = el('td');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number));
      tr.append(who, cell('ส่งงาน', s.sent + '/' + r.works), cell('เข้าล่าสุด', seen(s.daysAway)));
      s.cells.forEach(function (c, i) {
        var td = el('td');
        td.dataset.l = 'หน่วย ' + (i + 1);
        td.append(c.state === 'empty' ? document.createTextNode('–') : el('span', 'chip ' + STATE[c.state], cellText(c)));
        tr.append(td);
      });
      t.append(tr);
    });
    wrap.append(t); box.append(wrap);
    if (r.units.length) box.append(el('p', 'mut', r.units.map(function (u, i) { return 'หน่วย ' + (i + 1) + ' ' + u.title; }).join(' · ')));
    return box;
  }

  // ประกาศในวิชา: 3 รายการล่าสุด เขียน/จัดการเต็มหน้าที่ #news/<วิชา>
  function newsCard(n, courseId) {
    var box = el('section', 'card list');
    box.append(el('h2', '', 'ประกาศในวิชา'));
    var list = n && n.ok ? n.news.slice(0, 3) : [];
    if (!list.length) box.append(el('p', 'mut', 'ยังไม่มีประกาศ'));
    list.forEach(function (a) {
      var line = el('div', 'row'), t = el('span', 'who');
      t.append(el('b', '', a.title), el('p', 'mut', a.author + ' · ' + new Date(a.createdAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })));
      line.append(t);
      box.append(line);
    });
    var acts = el('div', 'acts');
    acts.append(link('btn small', 'เขียนประกาศ', '#news/' + courseId));
    if (n && n.ok && n.news.length > 3) acts.append(link('btn line small', 'ดูทั้งหมด ' + n.news.length + ' รายการ', '#news/' + courseId));
    else if (list.length) acts.append(link('btn line small', 'จัดการประกาศ', '#news/' + courseId));
    box.append(acts);
    return box;
  }

  khit.showProgress = function (courseId) {
    var want = location.hash;
    $('content').replaceChildren(el('div', 'sk'));
    Promise.all([khit.api('progress', { courseId: courseId }), khit.api('newsList', { courseId: courseId })]).then(function (res) {
      var r = res[0], n = res[1];
      if (location.hash !== want) return;
      if (!r.ok) return $('content').replaceChildren(el('p', 'mut', r.error));
      khit.setCourse(r.course);
      var grid = el('div', 'cols wide-left');
      grid.append(followUp(r, courseId), queueCard(r, courseId));
      // ซ้าย: ภาพรวมเดิมทั้งหมด ; ขวา: ประกาศในวิชา (เหมือนหน้าข้อมูลรายวิชา)
      var left = el('div', 'stack'), side = el('div', 'sidecol sticky'), cols = el('div', 'cols info-cols');
      var tools = el('div', 'acts');
      var rp = link('btn line small', 'พิมพ์รายงานรายวิชา', '#creport/' + courseId); rp.prepend(khit.icon('printer'));
      tools.append(rp);
      left.append.apply(left, [tools, stats(r, courseId), grid, pace(r), table(r)].filter(Boolean));
      side.append(newsCard(n, courseId));
      cols.append(left, side);
      $('content').replaceChildren(cols);
    });
  };
})();
