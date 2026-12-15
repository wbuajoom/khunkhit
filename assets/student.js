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

  var LABEL = { approved: ['อยู่ในห้องแล้ว', 'ok'], pending: ['รอครูอนุมัติ', 'wait'], rejected: ['ครูไม่อนุมัติ ตรวจข้อมูลแล้วส่งใหม่ได้', 'off'] };

  // การ์ดวิชา: เข้าเรียนได้ทั้งใบ ; รออนุมัติมีปุ่มตรวจสอบสถานะ
  function card(e) {
    var approved = e.status === 'approved';
    var c = el(approved ? 'a' : 'div', 'card ccard');
    c.style.setProperty('--c', e.course.color);
    c.dataset.course = e.course.courseId;
    var top = el('div', 'line2');
    top.append(el('span', 'stripe'), el('b', '', e.course.title));
    c.append(top);
    if (approved) {
      c.href = '#course/' + e.course.courseId;
      c.onclick = function () { khit.lastCourse(e.course.courseId); };
      var p = e.progress;
      if (p) {
        top.append(p.complete ? (p.waiting ? khit.hourglass() : khit.tick()) : el('span', 'pct', p.percent + '%'));
        c.append(khit.bar(p.percent, e.course.color));
        if (p.complete) c.append(khit.chip(p.waiting ? ['ส่งครบแล้ว รอครูตรวจ', 'wait'] : ['เรียนครบแล้ว', 'ok']));
        else if (p.late) c.append(khit.chip(['ช้ากว่าแผน', 'back']));
      }
      if (e.course.closed) c.append(khit.chip(['ปิดวิชาแล้ว', 'off']));
      c.append(el('p', 'mut next', [e.course.teacherName, e.course.term].filter(Boolean).join(' · ')));
      return c;
    }
    var label = LABEL[e.status] || [e.status, 'off'];
    c.append(el('p', 'mut', 'เลขประจำตัว ' + e.studentId + ' · ' + e.classRoom + ' เลขที่ ' + e.number), khit.chip(label));
    if (e.status === 'pending') {
      var b = el('button', 'btn full', 'ตรวจสอบสถานะ');
      b.type = 'button';
      b.onclick = function () { b.disabled = true; load(); };
      c.append(b);
    }
    return c;
  }

  // การ์ด "วันนี้" ของวิชาที่เปิดล่าสุด
  function today(list) {
    var box = $('today');
    if (!list.length) { box.replaceChildren(); return khit.nav(location.hash === '#join' ? 'join' : 'home', ''); }
    var last = khit.lastCourse(), found = list.filter(function (e) { return e.course.courseId === last; })[0] || list[0];
    var id = found.course.courseId;
    khit.lastCourse(id);
    khit.nav(location.hash === '#join' ? 'join' : 'home', id);
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.api('myPath', { courseId: id }).then(function (r) {
      if (location.hash.slice(1)) return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      box.replaceChildren.apply(box, khit.homeCards(r, id));
      khit.courseProgress($('mine'), r, id);
      khit.api('myHome').then(function (h) {
        if (!h.ok || location.hash.slice(1)) return;
        var board = $('board');
        board.replaceChildren.apply(board, khit.homeBoard(h));
      });
    });
  }

  function loadNews() {
    khit.api('myNews').then(function (r) {
      if (!r.ok) return $('news').replaceChildren();
      $('news').replaceChildren.apply($('news'), r.news.map(function (a) { return khit.newsCard(a); }));
    });
  }

  // เปิดจากลิงก์เชิญ: ยังไม่มีวิชาเลยพาไปหน้าลงทะเบียน ; มีวิชาแล้วอยู่หน้าหลัก แค่ชวนลงทะเบียนวิชาใหม่
  function invitation(list) {
    if (!inviteCode || !form.elements.code.value) return;
    if (!list.length) {
      if (!asked && !location.hash) { asked = true; location.hash = 'join'; }
      return;
    }
    if (!invited || list.some(function (e) { return e.course.title === invited.title && e.course.teacherName === invited.teacherName; })) return;
    var card = el('section', 'card');
    card.append(el('h2', '', 'คำเชิญเข้าเรียน'), el('p', 'note', invited.title + ' · ' + invited.teacherName), khit.link('btn', 'ลงทะเบียนวิชานี้', '#join'));
    $('mine').append(card);
  }

  function load() {
    loadNews();
    var box = $('mine');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.api('myCourses').then(function (r) {
      if (!r.ok) { box.replaceChildren(el('p', 'mut', r.error)); return; }
      if (!r.enrollments.length) { box.replaceChildren(el('p', 'mut', 'ยังไม่มีวิชา ขอรหัสห้องจากครูแล้วลงทะเบียน'), khit.link('btn', 'ลงทะเบียนเรียน', '#join')); today([]); invitation([]); return; }
      box.replaceChildren.apply(box, r.enrollments.map(card));
      invitation(r.enrollments);
      today(r.enrollments.filter(function (e) { return e.status === 'approved'; }));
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
      khit.toast(r.status === 'approved' ? 'เข้าห้องเรียบร้อย' : r.late ? 'เลยช่วงลงทะเบียนแล้ว ส่งคำขอให้ครูพิจารณา' : 'ส่งคำขอแล้ว รอครูอนุมัติ');
      form.elements.code.value = '';
      location.hash = '';
    });
  });

  // #course/<id> #lesson/<id>/<itemId> #work/<id>/<workId> #plan|works|scores|info/<id>
  var SECTIONS = { course: 'home', lesson: 'home', work: 'works', plan: 'plan', works: 'works', scores: 'scores', info: 'home' };
  function route() {
    var part = location.hash.slice(1).split('/');
    var inCourse = !!SECTIONS[part[0]] && !!part[1];
    var joining = part[0] === 'join';
    $('joinpage').hidden = !joining;
    $('home').hidden = inCourse || joining;
    document.body.classList.toggle('sub', inCourse);
    $('course').hidden = !inCourse;
    if (inCourse) { khit.lastCourse(part[1]); khit.nav(SECTIONS[part[0]], part[1]); }
    if (joining) { $('course').replaceChildren(); khit.nav('join', khit.lastCourse()); load(); }
    else if (!inCourse) { $('course').replaceChildren(); khit.nav('home', khit.lastCourse()); load(); }
    else if (part[0] === 'work') khit.showStudentWork(part[1], part[2]);
    else if (part[0] === 'course' || part[0] === 'lesson') khit.showCourse(part[1], part[0] === 'lesson' ? part[2] : '');
    else khit.showSection(part[0], part[1]);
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
    $('hello').textContent = 'สวัสดี ' + user.name;
    khit.account(user);
    if (!form.elements.name.value) form.elements.name.value = user.name;
    if (location.hash === '#join') history.replaceState(null, '', location.pathname + location.search);
    route();
  });
})();
