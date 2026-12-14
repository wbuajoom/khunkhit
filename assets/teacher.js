// หน้าครู: วิชาของฉัน สร้างวิชา ตั้งค่าห้อง อนุมัตินักเรียน และผู้ดูแลเชิญครู
(function () {
  var $ = khit.$, el = khit.el, me;

  function button(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.onclick = function () { onClick(b); };
    return b;
  }

  // ---------- หน้าย่อยเลือกด้วย # ----------
  function route() {
    if (!me || !me.isTeacher) return;
    var hash = location.hash.slice(1);
    var roomId = hash.indexOf('room/') === 0 ? hash.slice(5) : '';
    var part = hash.split('/');
    var sub = ['content', 'works', 'work', 'grades', 'progress'].indexOf(part[0]) >= 0 && !!part[1];
    $('content').hidden = !sub;
    drawTabs(roomId ? 'room' : sub ? part[0] : '', roomId || (sub ? part[1] : ''));
    if (sub) { if (part[0] === 'content') khit.showContent(part[1]); else if (part[0] === 'progress') khit.showProgress(part[1]); else khit.showWork(part); }
    $('courses').hidden = !(!hash);
    $('newCourse').hidden = hash !== 'new';
    $('room').hidden = !roomId;
    $('admin').hidden = !(!hash && me.isAdmin);
    if (!hash) loadCourses();
    if (roomId) { $('room').replaceChildren(el('div', 'sk')); loadRoom(roomId); }
  }

  var TABS = [['progress', 'ภาพรวม'], ['room', 'นักเรียน'], ['content', 'เนื้อหา'], ['works', 'งาน'], ['grades', 'คะแนน']];
  function drawTabs(current, courseId) {
    var box = $('tabs');
    box.hidden = !courseId;
    if (!courseId) return box.replaceChildren();
    var back = el('a', 'back', 'วิชาของฉัน'), nav = el('nav', 'tabs');
    back.href = '#';
    TABS.forEach(function (t) {
      var a = el('a', '', t[1]);
      a.href = '#' + t[0] + '/' + courseId;
      if (t[0] === current || (current === 'work' && t[0] === 'works')) a.setAttribute('aria-current', 'page');
      nav.append(a);
    });
    box.replaceChildren(back, nav);
  }

  function loadCourses() {
    var box = $('courseList');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.api('teacherCourses').then(function (r) {
      if (!r.ok) { box.replaceChildren(el('p', 'mut', r.error)); return; }
      if (!r.courses.length) { box.replaceChildren(el('p', 'mut', 'ยังไม่มีวิชา กด "สร้างวิชาใหม่" เพื่อเริ่ม')); return; }
      box.replaceChildren.apply(box, r.courses.map(function (c) {
        var a = el('a', 'course');
        a.href = '#progress/' + c.courseId;
        a.style.borderLeftColor = c.color;
        a.append(el('b', '', c.title), el('p', 'mut', [c.term, c.rooms, c.students + ' คน'].filter(Boolean).join(' · ')));
        if (c.pending) a.append(el('span', 'chip wait', 'รออนุมัติ ' + c.pending + ' คน'));
        return a;
      }));
    });
  }

  $('create').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, b = f.querySelector('button'), body = {};
    new FormData(f).forEach(function (v, k) { body[k] = v; });
    b.disabled = true;
    khit.api('createCourse', body).then(function (r) {
      b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      f.reset(); khit.toast('สร้างวิชาแล้ว'); location.hash = 'room/' + r.courseId;
    });
  });

  // ---------- ตั้งค่าห้อง ----------
  function loadRoom(courseId) {
    khit.api('courseRoom', { courseId: courseId }).then(function (r) {
      if (location.hash !== '#room/' + courseId) return;
      if (!r.ok) return $('room').replaceChildren(el('p', 'mut', r.error));
      var head = el('section', 'card course');
      head.style.borderLeftColor = r.course.color;
      head.append(el('h2', '', r.course.title), el('p', 'mut', [r.course.code, r.course.term, r.course.rooms].filter(Boolean).join(' · ')));
      var pending = r.students.filter(function (s) { return s.status === 'pending'; });
      var inRoom = r.students.filter(function (s) { return s.status === 'approved'; });
      $('room').replaceChildren(head,
        inviteCard(r.course),
        studentCard('รออนุมัติ ' + pending.length + ' คน', pending, courseId, 'ไม่มีคำขอค้าง'),
        studentCard('นักเรียนในห้อง ' + inRoom.length + ' คน', inRoom, courseId, 'ยังไม่มีนักเรียน ส่งรหัสห้องหรือลิงก์เชิญให้นักเรียน'));
    });
  }

  function act(action, body, b, done) {
    b.disabled = true;
    khit.api(action, body).then(function (r) {
      b.disabled = false;
      if (!r.ok) { khit.toast(r.error, true); } else if (done) khit.toast(done);
      loadRoom(body.courseId);
    });
  }

  function inviteCard(c) {
    var box = el('section', 'card');
    var link = new URL('student.html?code=' + c.joinCode, location.href).href;
    box.append(el('h2', '', 'เชิญนักเรียน'), el('p', 'code', c.joinCode), el('p', 'mut link', link),
      button('btn', 'คัดลอกลิงก์เชิญ', function () {
        var fail = function () { khit.toast('คัดลอกไม่ได้ ให้เลือกลิงก์แล้วคัดลอกเอง', true); };
        if (!navigator.clipboard) return fail();
        navigator.clipboard.writeText(link).then(function () { khit.toast('คัดลอกแล้ว'); }, fail);
      }));
    var open = el('div', 'row');
    var t = el('div', 'who');
    t.append(el('b', '', 'การรับนักเรียน'), el('p', 'mut', c.open ? 'เปิดรับอยู่' : 'ปิดรับแล้ว รหัสและลิงก์ใช้ไม่ได้'));
    open.append(t, button('btn line', c.open ? 'ปิดรับ' : 'เปิดรับ', function (b) {
      act('setRoom', { courseId: c.courseId, open: !c.open }, b, 'บันทึกแล้ว');
    }));
    var mode = el('div', 'row');
    var m = el('div', 'who');
    m.append(el('b', '', c.approval === 'auto' ? 'อนุมัติอัตโนมัติ' : 'ครูอนุมัติเอง'),
      el('p', 'mut', c.approval === 'auto' ? 'อีเมลโรงเรียนที่มีรหัสห้องเข้าได้ทันที (เลขประจำตัวซ้ำยังต้องให้ครูตรวจ)' : 'ตรวจชื่อและเลขประจำตัวทีละคน'));
    mode.append(m, button('btn line', c.approval === 'auto' ? 'เปลี่ยนเป็นครูอนุมัติเอง' : 'เปลี่ยนเป็นอัตโนมัติ', function (b) {
      act('setRoom', { courseId: c.courseId, approval: c.approval === 'auto' ? 'manual' : 'auto' }, b, 'บันทึกแล้ว');
    }));
    box.append(open, mode);
    return box;
  }

  function studentCard(title, list, courseId, empty) {
    var box = el('section', 'card');
    box.append(el('h2', '', title));
    if (!list.length) box.append(el('p', 'mut', empty));
    list.forEach(function (s) {
      var row = el('div', 'row'), who = el('div', 'who');
      who.append(el('b', '', s.name), el('p', 'mut', s.studentId + ' · ' + s.classRoom + ' เลขที่ ' + s.number), el('p', 'mut', s.email));
      if (s.duplicate) who.append(el('span', 'chip wait', 'เลขประจำตัวซ้ำกับคนอื่น'));
      row.append(who);
      var panel = s.status === 'approved' ? planPanel(s, courseId, who) : null;
      var decide = function (decision, done) {
        return function (b) { act('decide', { courseId: courseId, enrollId: s.enrollId, decision: decision }, b, done); };
      };
      if (s.status === 'pending') {
        row.append(button('btn teal', 'อนุมัติ', decide('approved', 'อนุมัติแล้ว')),
          khit.confirmButton('ปฏิเสธ', 'ยืนยันปฏิเสธ', decide('rejected', 'ปฏิเสธแล้ว')));
      } else {
        row.append(panel.toggle, khit.confirmButton('นำออก', 'ยืนยันนำออก', decide('removed', 'นำออกแล้ว')));
      }
      box.append(row);
      if (panel) box.append(panel.form);
    });
    return box;
  }

  // ---------- แผนรายคน ----------
  function planPanel(s, courseId, who) {
    who.append(el('p', 'mut plan', s.startDate
      ? 'แผน: เริ่ม ' + khit.thaiDate(s.startDate) + (s.endDate ? ' ถึง ' + khit.thaiDate(s.endDate) : '')
      : 'ยังไม่กำหนดแผน'));
    var form = el('form', 'formrow planform');
    form.hidden = true;
    var start = khit.datePicker('วันเริ่ม', s.startDate || khit.today());
    var hasEnd = el('label', 'check'), tick = el('input');
    tick.type = 'checkbox'; tick.checked = !!s.endDate;
    hasEnd.append(tick, document.createTextNode('กำหนดวันสิ้นสุด (ไม่กำหนด = คิดจากจำนวนสัปดาห์ของหน่วย)'));
    var end = khit.datePicker('วันสิ้นสุด', s.endDate || khit.today());
    end.box.hidden = !tick.checked;
    tick.onchange = function () { end.box.hidden = !tick.checked; };
    var save = el('button', 'btn teal', 'บันทึกแผน'); save.type = 'submit';
    form.append(start.box, hasEnd, end.box, save);
    if (s.startDate) form.append(khit.confirmButton('ลบแผน', 'ยืนยันลบแผน', function (b) {
      act('setPlan', { courseId: courseId, enrollId: s.enrollId, startDate: '' }, b, 'ลบแผนแล้ว');
    }));
    form.onsubmit = function (ev) {
      ev.preventDefault();
      act('setPlan', { courseId: courseId, enrollId: s.enrollId, startDate: start.value(), endDate: tick.checked ? end.value() : '' }, save, 'บันทึกแผนแล้ว');
    };
    var toggle = button('btn line', s.startDate ? 'แก้แผน' : 'ตั้งแผน', function () { form.hidden = !form.hidden; });
    return { form: form, toggle: toggle };
  }

  // ---------- ผู้ดูแล ----------
  function loadTeachers() {
    var box = $('teachers');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.api('listTeachers').then(function (r) {
      if (!r.ok) { box.replaceChildren(); return khit.toast(r.error, true); }
      box.replaceChildren.apply(box, r.teachers.map(teacherRow));
    });
  }

  function teacherRow(t) {
    var row = el('div', 'row'), who = el('div', 'who');
    who.append(el('b', '', t.name || t.email), el('p', 'mut', t.email));
    var label = !t.active ? 'ปิดสิทธิ์' : t.role === 'admin' ? 'ผู้ดูแล' : 'ครู';
    row.append(who, el('span', 'chip ' + (!t.active ? 'off' : t.role === 'admin' ? '' : 'ok'), label));
    if (t.email !== me.email) {
      row.append(button('btn line', t.active ? 'ปิดสิทธิ์' : 'เปิดสิทธิ์', function (b) {
        b.disabled = true;
        khit.api('setTeacherActive', { memberId: t.memberId, active: !t.active }).then(function (r) {
          if (!r.ok) { b.disabled = false; return khit.toast(r.error, true); }
          khit.toast('บันทึกแล้ว'); loadTeachers();
        });
      }));
    }
    return row;
  }

  $('invite').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, b = f.querySelector('button');
    b.disabled = true;
    khit.api('inviteTeacher', { email: f.email.value, name: f.name.value }).then(function (r) {
      b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      f.reset(); khit.toast('เชิญแล้ว แจ้งครูให้เข้าที่หน้าครูได้เลย'); loadTeachers();
    });
  });

  window.addEventListener('hashchange', route);
  khit.start(function (user) {
    me = user;
    $('hello').textContent = 'สวัสดี ' + user.name;
    $('denied').hidden = user.isTeacher;
    $('deniedEmail').textContent = user.email;
    route();
    if (user.isAdmin) loadTeachers();
  });
})();
