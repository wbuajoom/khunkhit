// ครู: แท็บนักเรียน (อนุมัติ รายชื่อ เชิญ) และหน้าแผนรายคน
(function () {
  var $ = khit.$, el = khit.el, link = khit.link;
  var courseId = '';

  function button(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.onclick = function () { onClick(b); };
    return b;
  }
  function act(action, body, b, done) {
    var want = location.hash;
    b.disabled = true;
    body.courseId = courseId;
    khit.api(action, body).then(function (r) {
      b.disabled = false;
      if (!r.ok) khit.toast(r.error, true); else if (done) khit.toast(done);
      if (location.hash === want) load(want.split('/')[2] || '');
    });
  }
  function decide(s, decision, done) {
    return function (b) { act('decide', { enrollId: s.enrollId, decision: decision }, b, done); };
  }
  function planText(s) {
    return s.startDate ? khit.thaiDate(s.startDate) + (s.endDate ? ' ถึง ' + khit.thaiDate(s.endDate) : '') : 'ยังไม่กำหนด';
  }
  function show(nodes) { $('room').replaceChildren.apply($('room'), nodes); }

  function inviteCard(c) {
    var box = el('section', 'card');
    var url = new URL('student.html?code=' + c.joinCode, location.href).href;
    var qr = khit.qrCanvas(url, 240);
    box.append(el('h2', '', 'เชิญนักเรียน'), el('p', 'code', c.joinCode), qr, el('p', 'mut link', url),
      button('btn line full', 'ดาวน์โหลดรูป QR', function () { khit.qrDownload(qr, 'QR-' + (c.code || c.joinCode) + '.png'); }),
      button('btn full', 'คัดลอกลิงก์เชิญ', function () {
        var fail = function () { khit.toast('คัดลอกไม่ได้ ให้เลือกลิงก์แล้วคัดลอกเอง', true); };
        if (!navigator.clipboard) return fail();
        navigator.clipboard.writeText(url).then(function () { khit.toast('คัดลอกแล้ว'); }, fail);
      }));
    return box;
  }

  function settingsCard(c) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'การรับเข้า'));
    function choice(type, name, on, title, sub, save) {
      var l = el('label', 'check'), i = el('input'), text = el('span', '', title);
      i.type = type; i.name = name; i.checked = on;
      if (sub) text.append(el('small', '', sub));
      i.onchange = function () { act('setRoom', save(i), i, 'บันทึกแล้ว'); };
      l.append(i, text);
      box.append(l);
    }
    choice('checkbox', 'open', c.open, 'เปิดรับนักเรียน', c.open ? '' : 'รหัสและลิงก์เชิญใช้ไม่ได้', function (i) { return { open: i.checked }; });
    choice('radio', 'approval', c.approval !== 'auto', 'ครูอนุมัติเอง', 'ตรวจชื่อและเลขประจำตัวทีละคน', function () { return { approval: 'manual' }; });
    choice('radio', 'approval', c.approval === 'auto', 'อนุมัติอัตโนมัติ', 'อีเมลโรงเรียนที่มีรหัสห้อง (เลขประจำตัวซ้ำยังต้องให้ครูตรวจ)', function () { return { approval: 'auto' }; });
    var chat = el('label', 'check'), ci = el('input'), ct = el('span', '', 'เปิดให้นักเรียนส่งข้อความถึงครูในหน้างาน');
    ct.append(el('small', '', 'ถามได้เฉพาะเรื่องงาน วันละไม่เกิน 10 ข้อความต่องาน ครูตอบแล้วนักเรียนได้อีเมลแจ้ง'));
    ci.type = 'checkbox'; ci.checked = !!c.chat;
    ci.onchange = function () { act('setRoom', { chat: ci.checked }, ci, 'บันทึกแล้ว'); };
    chat.append(ci, ct);
    box.append(el('h2', '', 'ข้อความในงาน'), chat);
    return box;
  }

  function pendingCard(list) {
    var box = el('section', 'card list');
    box.append(el('h2', '', 'รออนุมัติ ' + list.length + ' คน'));
    if (!list.length) box.append(el('p', 'mut', 'ไม่มีคำขอค้าง'));
    list.forEach(function (s) {
      var row = el('div', 'row wrap'), who = el('div', 'who'), acts = el('div', 'acts');
      who.append(el('b', '', s.name), el('p', 'mut', s.studentId + ' · ' + s.classRoom + ' เลขที่ ' + s.number + ' · ' + s.email));
      if (s.late) who.append(el('span', 'chip wait', 'สมัครหลังปิดรับ'));
      if (s.duplicate) who.append(el('span', 'chip wait', 'เลขประจำตัวซ้ำกับคนอื่น'));
      acts.append(button('btn small', 'อนุมัติ', decide(s, 'approved', 'อนุมัติแล้ว')),
        small(khit.confirmButton('ปฏิเสธ', 'ยืนยันปฏิเสธ', decide(s, 'rejected', 'ปฏิเสธแล้ว'))));
      row.append(who, acts);
      box.append(row);
    });
    return box;
  }
  function small(b) { b.classList.add('small'); return b; }

  function rosterCard(list) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'นักเรียนในห้อง ' + list.length + ' คน'));
    if (!list.length) { box.append(el('p', 'mut', 'ยังไม่มีนักเรียน ส่งรหัสห้องหรือลิงก์เชิญให้นักเรียน')); return box; }
    var t = el('table', 'stack-sm'), head = el('tr', 'th');
    ['ชื่อ', 'เลขประจำตัว', 'ห้อง', 'แผน', ''].forEach(function (h) { head.append(el('th', '', h)); });
    t.append(head);
    list.forEach(function (s) {
      var tr = el('tr'), name = el('td'), acts = el('div', 'acts'), last = el('td');
      name.append(el('b', '', s.name), el('p', 'mut', s.email));
      function cell(label, text) { var td = el('td', '', text); td.dataset.l = label; return td; }
      acts.append(link('btn line small', s.startDate ? 'ดูแผน' : 'ตั้งแผน', '#room/' + courseId + '/' + s.enrollId),
        small(khit.confirmButton('นำออก', 'ยืนยันนำออก', decide(s, 'removed', 'นำออกแล้ว'))));
      last.append(acts);
      tr.append(name, cell('เลขประจำตัว', s.studentId), cell('ห้อง', s.classRoom + ' เลขที่ ' + s.number), cell('แผน', planText(s)), last);
      t.append(tr);
    });
    var wrap = el('div', 'tablewrap'); wrap.append(t); box.append(wrap);
    return box;
  }

  function drawRoom(r) {
    var inRoom = r.students.filter(function (s) { return s.status === 'approved'; });
    var grid = el('div', 'cols wide-left'), left = el('div', 'stack'), right = el('div', 'stack');
    left.append(pendingCard(r.students.filter(function (s) { return s.status === 'pending'; })), rosterCard(inRoom));
    right.append(inviteCard(r.course), settingsCard(r.course));
    grid.append(left, right);
    show([el('h1', '', 'จัดการห้องเรียน'), grid]);
  }

  // ---------- แผนรายคน ----------
  // พักแผน: กำหนดส่งหลังวันเริ่มพักเลื่อนตามจำนวนวันที่พัก ไม่เก็บเหตุผล
  function pauseCard(s) {
    var form = el('form', 'card');
    form.append(el('h2', '', 'พักแผน'), el('p', 'mut', 'ใช้เมื่อนักเรียนป่วย แข่งขัน หรือไปต่างประเทศ ระบบเลื่อนกำหนดส่งตามจำนวนวันที่พัก ไม่ต้องบันทึกเหตุผล'));
    var from = khit.datePicker('เริ่มพัก', s.pauseStart || khit.today()), to = khit.datePicker('สิ้นสุดการพัก', s.pauseEnd || khit.today());
    var save = el('button', 'btn full', 'บันทึกการพัก'); save.type = 'submit';
    form.append(from.box, to.box, save);
    if (s.pauseStart) form.append(khit.confirmButton('ยกเลิกการพัก', 'ยืนยันยกเลิกการพัก', function (b) {
      act('setPause', { enrollId: s.enrollId, pauseStart: '' }, b, 'ยกเลิกการพักแล้ว');
    }));
    form.onsubmit = function (ev) {
      ev.preventDefault();
      act('setPause', { enrollId: s.enrollId, pauseStart: from.value(), pauseEnd: to.value() }, save, 'บันทึกการพักแล้ว');
    };
    return form;
  }

  function planCard(s) {
    var form = el('form', 'card');
    form.append(el('h2', '', s.name + ' · ' + s.classRoom), el('p', 'mut', 'เลขประจำตัว ' + s.studentId));
    var start = khit.datePicker('วันเริ่ม', s.startDate || khit.today());
    var hasEnd = el('label', 'check'), tick = el('input'), endText = el('span', '', 'กำหนดวันสิ้นสุด');
    tick.type = 'checkbox'; tick.checked = !!s.endDate;
    endText.append(el('small', '', 'ไม่กำหนด = คิดจากจำนวนสัปดาห์ของหน่วย'));
    hasEnd.append(tick, endText);
    var end = khit.datePicker('วันสิ้นสุด', s.endDate || khit.today());
    end.box.hidden = !tick.checked;
    tick.onchange = function () { end.box.hidden = !tick.checked; };
    var save = el('button', 'btn full', 'บันทึกแผน'); save.type = 'submit';
    form.append(start.box, hasEnd, end.box, save);
    if (s.startDate) form.append(khit.confirmButton('ลบแผน', 'ยืนยันลบแผน', function (b) {
      act('setPlan', { enrollId: s.enrollId, startDate: '' }, b, 'ลบแผนแล้ว');
    }));
    form.onsubmit = function (ev) {
      ev.preventDefault();
      act('setPlan', { enrollId: s.enrollId, startDate: start.value(), endDate: tick.checked ? end.value() : '' }, save, 'บันทึกแผนแล้ว');
    };
    return form;
  }

  function scheduleCard(p, row) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'กำหนดรายหน่วย (คำนวณจากวันเริ่ม)'));
    if (!p || !p.ok) { box.append(el('p', 'mut', (p && p.error) || 'โหลดความคืบหน้าไม่สำเร็จ')); return box; }
    if (!row || !row.plan) { box.append(el('p', 'mut', 'ตั้งวันเริ่มแล้วกด "บันทึกแผน" เพื่อดูกำหนดรายหน่วย')); return box; }
    if (!row.plan.units) { box.append(el('p', 'mut', 'หลังบ้านยังไม่ได้อัปเดต (ต้อง Deploy เวอร์ชันใหม่ใน Apps Script)')); return box; }
    var t = el('table', 'stack-sm'), head = el('tr', 'th'), today = khit.today();
    ['หน่วย', 'สัปดาห์', 'ส่งภายใน', 'สถานะ'].forEach(function (h) { head.append(el('th', '', h)); });
    t.append(head);
    p.units.forEach(function (u, i) {
      var slot = row.plan.units[i], cell = row.cells[i], tr = el('tr'), name = el('td');
      name.append(el('b', '', (i + 1) + ' ' + u.title));
      var state = cell.state === 'done' ? ['จบแล้ว', 'ok'] : row.plan.behind.indexOf(u.title) >= 0 || cell.state === 'overdue' ? ['เกินกำหนด', 'back']
        : !slot ? ['ไม่อยู่ในแผน', 'off'] : cell.state === 'opened' ? ['กำลังเรียน', ''] : ['ยังไม่เริ่ม', 'off'];
      function td(label, text) { var n = el('td', '', text); n.dataset.l = label; return n; }
      var st = el('td'); st.append(khit.chip(state));
      tr.append(name, td('สัปดาห์', slot ? slot.fromWeek + (slot.toWeek > slot.fromWeek ? '-' + slot.toWeek : '') : '–'),
        td('ส่งภายใน', slot ? khit.thaiDate(slot.due) : '–'), st);
      t.append(tr);
    });
    var wrap = el('div', 'tablewrap'); wrap.append(t); box.append(wrap);
    return box;
  }

  function drawStudent(r, p, enrollId) {
    var s = r.students.filter(function (x) { return x.enrollId === enrollId && x.status === 'approved'; })[0];
    var back = link('btn line small', 'กลับไปรายชื่อ', '#room/' + courseId), head = el('div', 'head');
    head.append(el('h1', '', 'แผนรายคน'), back);
    var evid = link('btn line small', 'แฟ้มหลักฐานการเรียน', '#evidence/' + courseId + '/' + enrollId);
    if (!s) return show([head, el('p', 'mut', 'ไม่พบนักเรียนคนนี้ในห้อง')]);
    var row = p.ok && p.students.filter(function (x) { return x.enrollId === enrollId; })[0];
    var grid = el('div', 'cols narrow-left');
    var left = el('div', 'stack');
    left.append(planCard(s), pauseCard(s));
    head.append(evid);
    grid.append(left, scheduleCard(p, row));
    show([head, grid]);
  }

  function load(enrollId) {
    var want = location.hash, body = { courseId: courseId };
    Promise.all([khit.api('courseRoom', body), enrollId ? khit.api('progress', { courseId: courseId }) : null]).then(function (res) {
      if (location.hash !== want) return;
      var r = res[0];
      if (!r.ok) return show([el('p', 'mut', r.error)]);
      khit.setCourse(r.course);
      if (enrollId) drawStudent(r, res[1], enrollId); else drawRoom(r);
    });
  }

  khit.showRoom = function (id, enrollId) {
    courseId = id;
    show([el('div', 'sk')]);
    load(enrollId);
  };
})();
