// หน้าครู: หัวเรื่องและแท็บ รายการวิชา สร้างวิชา และผู้ดูแลเชิญครู
(function () {
  var $ = khit.$, el = khit.el, me, courses = {}, current = '';

  // ---------- หัวเรื่อง ----------
  var TABS = [['progress', 'ภาพรวม'], ['news', 'ประกาศ'], ['room', 'จัดการห้องเรียน'], ['info', 'ข้อมูลรายวิชา'], ['content', 'โครงสร้างรายวิชา'], ['works', 'สร้างใบงาน/แบบทดสอบ'], ['grades', 'คะแนน']];
  function drawTabs(current, courseId) {
    var box = $('tabs');
    box.hidden = !courseId;
    if (!courseId) return box.replaceChildren();
    box.replaceChildren.apply(box, TABS.map(function (t) {
      var a = khit.link('', t[1], '#' + t[0] + '/' + courseId);
      if (t[0] === current) a.setAttribute('aria-current', 'page');
      return a;
    }));
  }

  // ชื่อวิชาบนหัวเรื่อง ; หน้าย่อยเรียกเมื่อได้ข้อมูลวิชา
  khit.setCourse = function (c) {
    courses[c.courseId] = c;
    if (c.courseId === current) header();
  };
  function header() {
    var c = courses[current];
    $('backLink').hidden = !location.hash;
    $('hello').textContent = current ? (c ? c.title : '') : 'สวัสดี ' + me.name;
    $('subtitle').textContent = current ? (c ? [c.term ? 'ภาคเรียนที่ ' + c.term : '', c.rooms].filter(Boolean).join(' · ') : '') : 'ห้องทำงานของครู';
  }

  // ---------- หน้าย่อยเลือกด้วย # ----------
  function route() {
    if (!me || !me.isTeacher) return;
    var hash = location.hash.slice(1), part = hash.split('/');
    var sub = ['room', 'info', 'content', 'works', 'work', 'grades', 'progress', 'news'].indexOf(part[0]) >= 0 && !!part[1];
    current = sub ? part[1] : '';
    header();
    drawTabs(sub ? (part[0] === 'work' ? 'works' : part[0]) : '', current);
    $('room').hidden = !(sub && part[0] === 'room');
    $('content').hidden = !(sub && part[0] !== 'room' && part[0] !== 'news' && part[0] !== 'info');
    $('info').hidden = !(sub && part[0] === 'info');
    $('news').hidden = !(part[0] === 'news');
    $('courses').hidden = !!hash;
    $('newCourse').hidden = hash !== 'new';
    $('admin').hidden = !(hash === 'teachers' && me.isAdmin);
    document.querySelector('.me').open = false;
    if (hash === 'teachers' && me.isAdmin) loadTeachers();
    if (!hash) loadCourses();
    if (hash === 'news') khit.showNews('');
    if (sub) {
      if (part[0] === 'room') khit.showRoom(part[1], part[2] || '');
      else if (part[0] === 'info') khit.showInfo(part[1]);
      else if (part[0] === 'content') khit.showContent(part[1]);
      else if (part[0] === 'progress') khit.showProgress(part[1]);
      else if (part[0] === 'news') khit.showNews(part[1]);
      else khit.showWork(part);
    }
    window.scrollTo(0, 0);
  }

  function loadCourses() {
    var box = $('courseList');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.api('teacherCourses').then(function (r) {
      if (!r.ok) { box.replaceChildren(el('p', 'mut', r.error)); return; }
      $('newsCount').hidden = !r.pendingNews;
      $('newsCount').textContent = 'รออนุมัติ ' + r.pendingNews;
      if (!r.courses.length) { box.replaceChildren(el('p', 'mut', 'ยังไม่มีวิชา กด "สร้างวิชาใหม่" เพื่อเริ่ม')); return; }
      box.replaceChildren.apply(box, r.courses.map(function (c) {
        courses[c.courseId] = c;
        var a = khit.link('card course', '', '#progress/' + c.courseId);
        a.style.setProperty('--c', c.color);
        a.append(el('h2', '', c.title), el('p', 'mut', [c.term, c.rooms, c.students + ' คน'].filter(Boolean).join(' · ')));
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
    var row = el('div', 'row wrap'), who = el('div', 'who');
    who.append(el('b', '', t.name || t.email), el('p', 'mut', t.email));
    var label = !t.active ? 'ปิดสิทธิ์' : t.role === 'admin' ? 'ผู้ดูแล' : 'ใช้งานอยู่';
    row.append(who, el('span', 'chip ' + (!t.active ? 'off' : t.role === 'admin' ? '' : 'ok'), label));
    if (t.email !== me.email) {
      var b = el('button', 'btn line small', t.active ? 'ปิดสิทธิ์' : 'เปิดสิทธิ์');
      b.type = 'button';
      b.onclick = function () {
        b.disabled = true;
        khit.api('setTeacherActive', { memberId: t.memberId, active: !t.active }).then(function (r) {
          if (!r.ok) { b.disabled = false; return khit.toast(r.error, true); }
          khit.toast('บันทึกแล้ว'); loadTeachers();
        });
      };
      row.append(b);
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
    khit.account(user);
    header();
    $('denied').hidden = user.isTeacher;
    $('deniedEmail').textContent = user.email;
    $('adminLink').hidden = $('usersButton').hidden = !user.isAdmin;
    route();
  });
})();
