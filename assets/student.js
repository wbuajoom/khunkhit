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
    if (e.status === 'approved') c.append(el('p', 'mut', 'บทเรียนจะเปิดให้ใช้ในรอบพัฒนาถัดไป'));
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

  khit.start(function (user) {
    $('hello').textContent = 'สวัสดี ' + user.name;
    $('who').textContent = user.email;
    if (!form.elements.name.value) form.elements.name.value = user.name;
    load();
  });
})();
