// หน้านักเรียน: ลิงก์เชิญ ลงทะเบียน และสถานะวิชา
(function () {
  var $ = khit.$, el = khit.el, form = $('join');
  var inviteCode = new URLSearchParams(location.search).get('code') || '';
  var filled = false, invited = null, asked = false;

  if (inviteCode) {
    form.elements.code.value = inviteCode;
    khit.api('invite', { code: inviteCode }).then(function (r) {
      if (!r.ok) return khit.toast(r.error, true);
      $('invTitle').textContent = r.course.title;
      $('invTeacher').textContent = r.course.teacherName;
      invited = r.course;
      $('invite').hidden = false;
      $('plainTitle').hidden = true;
    });
  }

  // เปิดจากลิงก์เชิญ: ยังไม่มีวิชาเลยพาไปหน้าลงทะเบียน ; มีวิชาแล้วอยู่หน้าหลัก แค่ชวนลงทะเบียนวิชาใหม่
  function inviteCard(list) {
    if (!inviteCode || !invited || list.some(function (e) { return e.course.title === invited.title && e.course.teacherName === invited.teacherName; })) return null;
    var card = el('section', 'card');
    card.append(el('h2', '', 'คำเชิญเข้าเรียน'), el('p', 'note', invited.title + ' · ' + invited.teacherName), khit.link('btn', 'ลงทะเบียนวิชานี้', '#courses'));
    return card;
  }

  function prefill(list) {
    if (filled || !list.length) return;
    filled = true;
    var last = list[list.length - 1];
    ['studentId', 'name', 'classRoom', 'number'].forEach(function (k) {
      if (!form.elements[k].value) form.elements[k].value = last[k];
    });
  }

  // ปุ่มลงทะเบียนมุมขวาบน: เปิด/ปิดฟอร์ม
  function setJoin(open, focus) {
    var box = $('joinbox'), b = $('joinToggle');
    box.hidden = !open;
    b.setAttribute('aria-expanded', String(open));
    b.classList.toggle('line', open);
    if (open && focus) { var first = box.querySelector('input'); if (first) first.focus(); }
  }
  $('joinToggle').onclick = function () { setJoin($('joinbox').hidden, true); };

  function loadCourses() {
    var box = $('enrolled');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.api('myCourses').then(function (r) {
      if (location.hash.slice(1) !== 'courses') return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      prefill(r.enrollments);
      if (!r.enrollments.length || (inviteCode && form.elements.code.value)) setJoin(true);
      box.replaceChildren.apply(box, khit.coursesPage(r.enrollments, loadCourses, inviteCard(r.enrollments)));
    });
  }

  function loadHome() {
    var box = $('overview');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'), el('div', 'sk'));
    Promise.all([khit.api('myHome'), khit.api('myNews'), inviteCode ? khit.api('myCourses') : Promise.resolve(null)]).then(function (x) {
      if (location.hash.slice(1)) return;
      var h = x[0], n = x[1], c = x[2];
      if (!h.ok) return box.replaceChildren(el('p', 'mut', h.error));
      if (c && c.ok) {
        prefill(c.enrollments);
        if (!c.enrollments.length && !asked) { asked = true; location.hash = 'courses'; return; }
      }
      khit.lastCourse(h.resume ? h.resume.courseId : '');
      box.replaceChildren.apply(box, khit.overview(h, n.ok ? n.news : [], c && c.ok ? inviteCard(c.enrollments) : null));
    });
  }

  function loadAll(kind) {
    var box = $('allpage');
    box.replaceChildren(el('div', 'sk'), el('div', 'sk'));
    khit.api(kind === 'works' ? 'myHome' : 'myResults', kind === 'works' ? { all: true } : {}).then(function (r) {
      if (location.hash.slice(1) !== kind) return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      box.replaceChildren.apply(box, kind === 'works' ? khit.allWorks(r) : khit.allResults(r));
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
      khit.toast(r.status === 'approved' ? 'เข้าห้องเรียบร้อย' : r.late ? 'เลยช่วงลงทะเบียนแล้ว ส่งคำขอให้ครูพิจารณา' : 'ส่งคำขอแล้ว รอครูอนุมัติ');
      form.elements.code.value = '';
      setJoin(false);
      if (location.hash === '#courses') loadCourses(); else location.hash = 'courses';
    });
  });

  // #course/<id> #lesson/<id>/<itemId> #work/<id>/<workId> #plan|works|scores|info/<id>  ; ไม่มี id = รวมทุกวิชา: #courses #works #scores
  var SECTIONS = { course: 'course', lesson: 'course', work: 'works', plan: 'plan', works: 'works', scores: 'scores', info: 'course' };
  function route() {
    var part = location.hash.slice(1).split('/');
    if (part[0] === 'join') part = ['courses'];
    var inCourse = !!SECTIONS[part[0]] && !!part[1];
    var top = part[0] === 'courses' ? 'courses' : (part[0] === 'works' || part[0] === 'scores') && !part[1] ? part[0] : '';
    $('joinpage').hidden = top !== 'courses';
    $('allpage').hidden = !(top === 'works' || top === 'scores');
    $('home').hidden = inCourse || !!top;
    document.body.classList.toggle('sub', inCourse);
    if (khit.mountSwitch) khit.mountSwitch(null);
    $('course').hidden = !inCourse;
    $('course').replaceChildren();
    if (inCourse) {
      khit.lastCourse(part[1]); khit.nav(SECTIONS[part[0]], part[1]);
      if (part[0] === 'work') khit.showStudentWork(part[1], part[2]);
      else if (part[0] === 'course' || part[0] === 'lesson') khit.showCourse(part[1], part[0] === 'lesson' ? part[2] : '');
      else khit.showSection(part[0], part[1]);
    } else if (top === 'courses') { khit.nav('courses', ''); loadCourses(); }
    else if (top) { khit.nav(top, ''); loadAll(top); }
    else { khit.nav('home', ''); loadHome(); }
    window.scrollTo(0, 0);
  }
  var started = false;
  window.addEventListener('hashchange', function () {
    // กำลังทำแบบทดสอบ: ปุ่มย้อนกลับไม่พาออกจากข้อสอบ
    if (khit.exam) {
      if (location.hash !== khit.exam) { history.replaceState(null, '', khit.exam); khit.toast('ส่งคำตอบก่อนออกจากแบบทดสอบ', true); }
      return;
    }
    if (started) route();
  });

  khit.start(function (user) {
    started = true;
    khit.user = user;
    if (khit.pending) khit.pending.flush();
    $('hello').textContent = 'สวัสดี ' + user.name;
    khit.account(user);
    if (!form.elements.name.value) form.elements.name.value = user.name;
    route();
  });
})();
