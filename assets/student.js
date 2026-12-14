// หน้านักเรียน: ลิงก์เชิญ ลงทะเบียน และสถานะวิชา
(function () {
  var $ = khit.$, el = khit.el, form = $('join');
  var inviteCode = new URLSearchParams(location.search).get('code') || '';
  var filled = false;

  if (inviteCode) {
    form.elements.code.value = inviteCode;
    khit.api('invite', { code: inviteCode }).then(function (r) {
      if (!r.ok) return khit.toast(r.error, true);
      $('invTitle').textContent = r.course.title;
      $('invTeacher').textContent = r.course.teacherName;
      $('invite').style.borderLeftColor = r.course.color;
      $('invite').hidden = false;
    });
  }

  var LABEL = { approved: ['อยู่ในห้องแล้ว', 'ok'], pending: ['รอครูอนุมัติ', 'wait'], rejected: ['ครูไม่อนุมัติ ตรวจข้อมูลแล้วส่งใหม่ได้', 'off'] };

  function card(e) {
    var c = el('div', 'course');
    c.style.borderLeftColor = e.course.color;
    var label = LABEL[e.status] || [e.status, 'off'];
    c.append(el('b', '', e.course.title),
      el('p', 'mut', [e.course.teacherName, e.course.term].filter(Boolean).join(' · ')),
      el('p', 'mut', 'เลขประจำตัว ' + e.studentId + ' · ' + e.classRoom + ' เลขที่ ' + e.number),
      el('span', 'chip ' + label[1], label[0]));
    if (e.status === 'approved') {
      var go = el('a', 'btn teal', 'เข้าเรียน');
      go.href = '#course/' + e.course.courseId;
      c.append(go);
    }
    if (e.status === 'pending') {
      var b = el('button', 'btn line', 'ตรวจสอบสถานะ');
      b.type = 'button';
      b.onclick = function () { b.disabled = true; load(); };
      c.append(b);
    }
    return c;
  }

  function load() {
    var box = $('mine');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.api('myCourses').then(function (r) {
      if (!r.ok) { box.replaceChildren(el('p', 'mut', r.error)); return; }
      if (!r.enrollments.length) { box.replaceChildren(el('p', 'mut', 'ยังไม่มีวิชา ขอรหัสห้องจากครูแล้วกรอกด้านล่าง')); return; }
      box.replaceChildren.apply(box, r.enrollments.map(card));
      var last = r.enrollments[r.enrollments.length - 1];
      if (!filled) {
        filled = true;
        ['studentId', 'name', 'classRoom', 'number'].forEach(function (k) {
          if (!form.elements[k].value) form.elements[k].value = last[k];
        });
      }
    });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var b = form.querySelector('button'), body = {};
    new FormData(form).forEach(function (v, k) { body[k] = v; });
    b.disabled = true;
    khit.api('join', body).then(function (r) {
      b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      khit.toast(r.status === 'approved' ? 'เข้าห้องเรียบร้อย' : 'ส่งคำขอแล้ว รอครูอนุมัติ');
      form.elements.code.value = '';
      load();
    });
  });

  // #course/<id> หรือ #lesson/<id>/<itemId>
  function route() {
    var part = location.hash.slice(1).split('/');
    var inCourse = ['course', 'lesson', 'work'].indexOf(part[0]) >= 0 && !!part[1];
    $('home').hidden = inCourse;
    $('course').hidden = !inCourse;
    if (part[0] === 'work' && inCourse) khit.showStudentWork(part[1], part[2]);
    else if (inCourse) khit.showCourse(part[1], part[0] === 'lesson' ? part[2] : '');
    else { $('course').replaceChildren(); load(); }
  }
  var started = false;
  window.addEventListener('hashchange', function () { if (started) route(); });

  khit.start(function (user) {
    started = true;
    $('hello').textContent = 'สวัสดี ' + user.name;
    $('who').textContent = user.email;
    if (!form.elements.name.value) form.elements.name.value = user.name;
    route();
  });
})();
