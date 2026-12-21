// หน้าครู: หัวเรื่องและแท็บ รายการวิชา สร้างวิชา และผู้ดูแลเชิญครู
(function () {
  var $ = khit.$, el = khit.el, me, courses = {}, current = '';

  // ---------- หัวเรื่อง ----------
  var TABS = [['progress', 'ภาพรวม'], ['room', 'จัดการห้องเรียน'], ['info', 'ข้อมูลรายวิชา'], ['content', 'โครงสร้างรายวิชา'], ['works', 'สร้างใบงาน/แบบทดสอบ'], ['grades', 'สมุดคะแนน']];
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

  // ---------- เมนูล่างบนมือถือ ----------
  var MAIN = [['progress', 'ภาพรวม', 'layout-dashboard'], ['content', 'โครงสร้าง', 'list-tree'], ['works', 'ใบงาน', 'file-pen-line'], ['grades', 'สมุดคะแนน', 'chart-column']];
  var MORE = [['room', 'จัดการห้องเรียน', 'users'], ['info', 'ข้อมูลรายวิชา', 'book-open-text']];
  function item(label, icon, href, on) {
    var a = khit.link('', '', href);
    a.append(khit.icon(icon), el('span', '', label));
    if (on) a.setAttribute('aria-current', 'page');
    return a;
  }
  var pending = 0; // คำขอประกาศที่รอผู้ดูแลอนุมัติ
  function badge(a) {
    var old = a.querySelector('.badge');
    if (old) old.remove();
    if (pending) a.append(el('i', 'badge', String(pending)));
  }
  function closeSheet() { $('msheet').hidden = true; $('msheet').replaceChildren(); }
  function openSheet(items) {
    var box = $('msheet'), panel = el('div', 'panel');
    if (!box.hidden) return closeSheet();
    items.forEach(function (i) { panel.append(i); });
    panel.onclick = closeSheet;
    box.replaceChildren(panel); box.hidden = false;
  }
  function moreButton(on, items) {
    var more = el('button', ''); more.type = 'button';
    more.append(khit.icon('menu'), el('span', '', 'เพิ่มเติม'));
    if (on) more.setAttribute('aria-current', 'page');
    more.onclick = function () { openSheet(items()); };
    return more;
  }
  $('msheet').addEventListener('click', function (ev) { if (ev.target === $('msheet')) closeSheet(); });
  function drawMobile(tab, courseId, hash) {
    var box = $('mnav'), list;
    closeSheet();
    if (courseId) {
      list = MAIN.map(function (t) { return item(t[1], t[2], '#' + t[0] + '/' + courseId, t[0] === tab); });
      list.push(moreButton(MORE.some(function (t) { return t[0] === tab; }), function () {
        return MORE.map(function (t) { return item(t[1], t[2], '#' + t[0] + '/' + courseId, t[0] === tab); });
      }));
    } else {
      list = [item('วิชาของฉัน', 'book-open', '#', !hash), item('ประกาศ', 'megaphone', '#news', hash === 'news'), item('รายงาน', 'chart-column', '#report', hash.indexOf('report') === 0), item('สร้างวิชา', 'circle-plus', '#new', hash === 'new')];
      badge(list[1]);
      if (me.isAdmin) list.push(moreButton(hash === 'teachers' || hash === 'data' || hash === 'terms', function () {
        return [item('จัดการผู้ใช้งาน', 'user-cog', '#teachers', hash === 'teachers' || hash === 'data'), item('ภาคเรียน', 'calendar-days', '#terms', hash === 'terms')];
      }));
    }
    box.replaceChildren.apply(box, list);
    box.hidden = false;
  }

  // ชื่อวิชาบนหัวเรื่อง ; หน้าย่อยเรียกเมื่อได้ข้อมูลวิชา
  khit.setCourse = function (c) {
    courses[c.courseId] = c;
    if (c.courseId === current) header();
  };
  function header() {
    var c = courses[current];
    $('backLink').hidden = !location.hash;
    var head = document.querySelector('.thead');
    head.classList.toggle('incourse', !!current);
    head.style.setProperty('--c', (c && c.color) || '#0B6FB0');
    $('hello').textContent = current ? (c ? c.title : '') : 'สวัสดี ' + me.name;
    $('subtitle').textContent = current ? (c ? [c.term ? 'ภาคเรียนที่ ' + c.term : '', c.rooms].filter(Boolean).join(' · ') : '') : 'ห้องทำงานของครู';
  }

  // ---------- หน้าย่อยเลือกด้วย # ----------
  function route() {
    if (!me || !me.isTeacher) return;
    var hash = location.hash.slice(1), part = hash.split('/');
    var sub = ['room', 'info', 'content', 'works', 'work', 'grades', 'progress', 'news', 'evidence', 'chat', 'creport'].indexOf(part[0]) >= 0 && !!part[1];
    current = sub ? part[1] : '';
    header();
    var tab = sub ? (part[0] === 'work' ? 'works' : part[0] === 'evidence' ? 'room' : part[0] === 'chat' ? 'works' : part[0] === 'news' || part[0] === 'creport' ? 'progress' : part[0]) : '';
    drawTabs(tab, current);
    drawMobile(tab, current, hash);
    $('room').hidden = !(sub && part[0] === 'room');
    $('content').hidden = !(sub && part[0] !== 'room' && part[0] !== 'news' && part[0] !== 'info');
    $('info').hidden = !(sub && part[0] === 'info');
    $('news').hidden = !(part[0] === 'news');
    $('courses').hidden = !!hash;
    $('newCourse').hidden = hash !== 'new';
    $('copyPage').hidden = part[0] !== 'copy';
    if (part[0] === 'copy') khit.showCopy(part[1] || '');
    $('admin').hidden = !(hash === 'teachers' && me.isAdmin);
    document.querySelector('.me').open = false;
    $('termAdmin').hidden = !(hash === 'terms' && me.isAdmin);
    $('dataAdmin').hidden = !(hash === 'data' && me.isAdmin);
    if (hash === 'data' && me.isAdmin) khit.showData();
    $('reportAdmin').hidden = part[0] !== 'report';
    if (part[0] === 'report') khit.showReport(part[1] ? part[1].replace('-', '/') : '', part[2] || '');
    if (hash === 'teachers' && me.isAdmin) { loadTeachers(); khit.showMailStatus(); }
    if (hash === 'terms' && me.isAdmin) khit.showTerms();
    if (hash === 'new') khit.fillTerms($('newTerm'), $('newTerm').value, true);
    if (!hash) loadCourses();
    if (hash === 'news') khit.showNews('');
    if (sub) {
      if (part[0] === 'room') khit.showRoom(part[1], part[2] || '');
      else if (part[0] === 'info') khit.showInfo(part[1]);
      else if (part[0] === 'content') khit.showContent(part[1]);
      else if (part[0] === 'progress') khit.showProgress(part[1]);
      else if (part[0] === 'creport') khit.printCourse(part[1], khit.meName);
      else if (part[0] === 'evidence') khit.showEvidence(part[1], part[2] || '');
      else if (part[0] === 'chat') khit.showChat(part[1], part[2] || '', part[3] || '');
      else if (part[0] === 'news') khit.showNews(part[1]);
      else khit.showWork(part);
    }
    window.scrollTo(0, 0);
  }

  function loadCourses() {
    var box = $('courseList');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    khit.showBoard();
    khit.api('teacherCourses').then(function (r) {
      if (!r.ok) { box.replaceChildren(el('p', 'mut', r.error)); return; }
      $('newsCount').hidden = !r.pendingNews;
      pending = r.pendingNews || 0;
      var news = document.querySelector('#mnav a[href="#news"]');
      if (news) badge(news);
      $('newsCount').textContent = 'รออนุมัติ ' + r.pendingNews;
      if (!r.courses.length) { box.replaceChildren(el('p', 'mut', 'ยังไม่มีวิชา กด "สร้างวิชาใหม่" เพื่อเริ่ม')); return; }
      // วิชาที่ปิดแล้วเรียงไว้ท้าย
      var list = r.courses.slice().sort(function (a, b) { return Number(a.closed) - Number(b.closed); });
      box.replaceChildren.apply(box, list.map(function (c) {
        courses[c.courseId] = c;
        var a = khit.link('card course', '', '#progress/' + c.courseId);
        a.style.setProperty('--c', c.color);
        a.append(el('h2', '', c.title), el('p', 'mut', [c.term, c.rooms, c.students + ' คน'].filter(Boolean).join(' · ')));
        if (c.pending) a.append(el('span', 'chip wait', 'รออนุมัติ ' + c.pending + ' คน'));
        if (c.extPending) a.append(el('span', 'chip wait', 'ขอเลื่อน ' + c.extPending + ' คำขอ'));
        if (c.closed) { a.classList.add('closed'); a.append(el('span', 'chip off', 'ปิดวิชาแล้ว')); }
        else if (c.termEnded) a.append(el('span', 'chip wait', 'จบภาคเรียนแล้ว ควรปิดวิชา'));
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
    khit.isAdmin = !!user.isAdmin; khit.meName = String(user.name || '');
    khit.account(user);
    header();
    $('denied').hidden = user.isTeacher;
    $('deniedEmail').textContent = user.email;
    $('adminLink').hidden = $('usersButton').hidden = $('termsLink').hidden = $('termsButton').hidden = !user.isAdmin;
    route();
  });
})();
