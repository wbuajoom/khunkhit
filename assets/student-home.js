// นักเรียน: เมนู การ์ดหน้าแรก แผนการเรียน งานของฉัน และผลการเรียน
(function () {
  var $ = khit.$, el = khit.el, link = khit.link;
  var LAST = 'khit_last';
  var ICONS = [['home', 'ภาพรวม', 'house'], ['courses', 'วิชาของฉัน', 'book-open-text'], ['works', 'งานของฉัน', 'clipboard-list'], ['scores', 'ผลการเรียน', 'chart-column']];
  var COURSE_ICONS = [['course', 'บทเรียน', 'book-open-text'], ['plan', 'แผน', 'calendar-days'], ['works', 'งาน', 'clipboard-list'], ['scores', 'ผลการเรียน', 'chart-column']];

  khit.lastCourse = function (id) {
    try { if (id) localStorage.setItem(LAST, id); return localStorage.getItem(LAST) || ''; } catch (e) { return id || ''; }
  };

  // สวิตช์มุมมองห้องสมุด/รายการ อยู่ข้างชื่อคุณคิดบนแถบหัว (ทั้งคอมและมือถือ)
  khit.mountSwitch = function (btn) {
    var top = document.querySelector('#app .top'); if (!top) return;
    var old = top.querySelector('.topsw'); if (old) old.remove();
    if (!btn) return;
    var w = el('div', 'topsw'), brand = top.querySelector('.brand');
    w.append(btn); brand ? brand.after(w) : top.prepend(w);
  };
  khit.switchBtn = function () {
    var btn = el('button', 'libswitch'), mv = el('span', 'mv', 'มุมมอง');
    btn.type = 'button'; btn.setAttribute('role', 'switch');
    btn.append(el('span', '', ''), el('span', 'libsw-track'));
    btn.firstChild.append(mv, document.createTextNode('ห้องสมุด'));
    return btn;
  };

  // เมนูล่าง: หน้าหลักมี 4 เมนูรวมทุกวิชา ; เมื่ออยู่ในวิชาเปลี่ยนเป็นเมนูของวิชานั้น
  khit.nav = function (current, courseId) {
    var box = $('nav');
    box.hidden = false;
    document.body.classList.add('navgap');
    var items = courseId ? COURSE_ICONS : ICONS;
    box.setAttribute('aria-label', courseId ? 'เมนูของวิชา' : 'เมนูนักเรียน');
    box.replaceChildren.apply(box, items.map(function (k) {
      var a = link('', '', k[0] === 'home' ? '#' : '#' + k[0] + (courseId ? '/' + courseId : ''));
      a.append(khit.icon(k[2]), el('span', '', k[1]));
      if (k[0] === current) a.setAttribute('aria-current', 'page');
      return a;
    }));
    // มือถือ: เมนูย่อเป็นวงกลมไอคอนแฮมเบอร์เกอร์ที่มุมขวา กดแล้วขยาย ; ไปหน้าอื่นแล้วย่อกลับ
    var tg = el('button', 'navtoggle'); tg.type = 'button'; tg.setAttribute('aria-controls', 'nav'); tg.setAttribute('aria-label', 'เมนู');
    tg.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="hb" d="M4 7h16M4 12h16M4 17h16"/><path class="xx" d="M6 6l12 12M18 6L6 18"/></svg>';
    function setOpen(o) { box.classList.toggle('collapsed', !o); tg.setAttribute('aria-expanded', String(o)); }
    tg.onclick = function (e) { e.stopPropagation(); setOpen(box.classList.contains('collapsed')); };
    box.append(tg); setOpen(false);
    if (!box.dataset.outside) { box.dataset.outside = '1'; document.addEventListener('click', function (e) { if (!box.contains(e.target) && !box.classList.contains('collapsed')) { box.classList.add('collapsed'); var t = box.querySelector('.navtoggle'); if (t) t.setAttribute('aria-expanded', 'false'); } }); }
  };

  // แถบหัวสีของวิชา พร้อมปุ่มกลับ
  khit.hero = function (color, title, sub, back) {
    var box = el('header', 'hero');
    box.style.setProperty('--c', color);
    box.append(link('', '← กลับ', back || '#courses'), el('h1', '', title));
    if (sub) box.append(el('p', '', sub));
    return box;
  };
  khit.itemHref = function (courseId, it) {
    return it.kind === 'work' ? '#work/' + courseId + '/' + it.refId : '#lesson/' + courseId + '/' + it.itemId;
  };

  function daysTo(dueAt) {
    return Math.round((Date.parse(String(dueAt).slice(0, 10)) - Date.parse(khit.today())) / 86400000);
  }
  khit.dueText = function (dueAt) {
    var n = daysTo(dueAt);
    return n < 0 ? 'เลยกำหนด' : n === 0 ? 'ส่งวันนี้' : n === 1 ? 'ส่งพรุ่งนี้' : 'ส่งใน ' + n + ' วัน';
  };
  // ป้ายสถานะของรายการเรียน
  khit.itemState = function (it) {
    if (it.kind === 'work') {
      var s = it.sub && it.sub.status;
      if ((!s || s === 'none') && it.dueAt) return [khit.dueText(it.dueAt), daysTo(it.dueAt) < 0 ? 'back' : 'wait'];
      return khit.subLabel(it.sub);
    }
    return it.done ? ['เรียนแล้ว', 'ok'] : ['ยังไม่เรียน', 'off'];
  };
  khit.itemRow = function (courseId, it) {
    var row = link('row item', '', khit.itemHref(courseId, it)), who = el('span', 'who', khit.kindLabel(it) + ': ' + it.title);
    if (it.kind === 'work' && it.counted === false) who.append(el('p', 'mut', 'ไม่นับคะแนน'));
    row.append(khit.kindIcon(it), who, khit.chip(khit.itemState(it)));
    return row;
  };

  // หน่วยที่กำลังเรียน: หน่วยแรกที่เปิดแล้วและยังมีข้อบังคับค้าง ไม่มีจึงดูข้อเสริม
  khit.currentUnit = function (path) {
    var pick = function (need) {
      for (var i = 0; i < path.units.length; i++) {
        var list = path.units[i].items.filter(function (it) { return !it.done && (!need || it.required); });
        if (list.length) return { unit: path.units[i], n: i + 1, item: list[0], left: path.units[i].items.filter(function (it) { return !it.done; }).length };
      }
      return null;
    };
    return pick(true) || pick(false);
  };

  function renderPlan(path, id) {
    var p = path.plan;
    var nodes = [khit.hero(path.course.color, 'แผนการเรียนของฉัน', path.course.title + (p && p.hours ? ' · ' + p.hours + ' ชั่วโมง' : ''))];
    if (p && p.pause) nodes.push(el('p', 'note', 'พักแผน ' + khit.thaiDate(p.pause.start) + ' ถึง ' + khit.thaiDate(p.pause.end) + ' (กำหนดส่งหลังจากนี้เลื่อนตามให้แล้ว)'));
    nodes.push(el('p', 'mut', p ? 'กำหนดส่งคิดจากวันเริ่มของคุณ (' + khit.thaiDate(p.startDate) + ') ไม่ใช่วันของห้องปกติ'
      : 'ครูยังไม่ได้กำหนดแผนรายคนให้คุณ ใช้กำหนดส่งของแต่ละงาน'));
    var today = khit.today();
    path.units.forEach(function (u, i) {
      var box = link('card unit', '', '#course/' + id), who = el('div', 'who');
      var waits = u.complete && u.items.some(khit.isWaiting);
      var state = waits ? ['รอตรวจ', 'wait'] : u.complete ? ['จบแล้ว', 'ok'] : u.late ? ['เกินกำหนด', 'back'] : u.locked ? ['ยังไม่เปิด', 'off']
        : u.start && u.start > today ? ['ยังไม่ถึงช่วง', 'off'] : ['กำลังเรียน', ''];
      var bits = [];
      if (u.fromWeek) bits.push('สัปดาห์ ' + u.fromWeek + (u.toWeek > u.fromWeek ? '-' + u.toWeek : ''));
      if (u.hours) bits.push(u.hours + ' ชั่วโมง');
      if (u.due && !u.complete) bits.push('ส่งภายใน ' + khit.thaiDate(u.due));
      who.append(el('b', '', u.title), el('p', 'mut', bits.join(' · ')));
      box.append(waits ? khit.hourglass() : u.complete ? khit.tick() : el('span', 'num ' + (state[1] === '' ? 'now' : ''), String(i + 1)), who, khit.chip(state));
      nodes.push(box);
    });
    if (!path.units.length) nodes.push(el('p', 'mut', 'ครูยังไม่ได้เผยแพร่บทเรียน'));
    return nodes;
  }

  function renderScores(path, id) {
    var r = path.mine, nodes = [el('h1', 'plain', 'ผลการเรียน')];
    if (!r || !r.ok) return nodes.concat(el('p', 'mut', (r && r.error) || 'หลังบ้านยังไม่ได้อัปเดต'));
    var graded = r.works.filter(function (w) { return w.sub && w.sub.status === 'graded'; }).length;
    if (r.grade) {
      var g = el('section', 'card grade'), info = el('div');
      info.append(el('b', '', path.course.title), el('p', 'mut', (r.grade.announced ? 'ผลตัดเกรด คะแนนรวม ' : 'คะแนนรวมตอนนี้ ') + (r.grade.total === null ? '–' : r.grade.total)));
      g.append(el('strong', '', r.grade.result), info);
      nodes.push(g);
    }
    if (r.criteria && r.criteria.checks.length) {
      var kb = el('section', 'card list');
      kb.append(el('h2', '', 'เกณฑ์จบวิชาของคุณ'));
      r.criteria.checks.forEach(function (x) {
        var row = el('div', 'row'), who = el('span', 'who', x.label);
        who.append(el('p', 'mut', x.key === 'required' ? 'ส่งแล้ว ' + x.have + ' จาก ' + x.need : 'ตอนนี้ ' + x.have + '%'));
        row.append(who, khit.chip(x.ok ? ['ผ่านแล้ว', 'ok'] : ['ยังไม่ถึง', 'back']));
        kb.append(row);
      });
      nodes.push(kb);
    }
    var total = el('section', 'total');
    total.style.setProperty('--c', path.course.color);
    total.append(el('p', '', path.course.title), el('b', '', r.earned + ' / ' + r.max), el('p', '', 'เฉพาะงานที่ครูตรวจแล้ว ' + graded + ' จาก ' + r.works.length + ' งาน'));
    nodes.push(total);
    if (r.works.length) {
      var box = el('section', 'card list');
      r.works.forEach(function (w) {
        var row = link('row', '', '#work/' + id + '/' + w.workId), who = el('span', 'who', w.title), done = w.sub && w.sub.status === 'graded';
        if (w.counted === false) who.append(el('p', 'mut', 'ไม่นับคะแนน (ไม่รวมในคะแนนรวม)'));
        if (done && w.sub.feedback) who.append(el('p', 'mut', 'ครู: ' + w.sub.feedback));
        row.append(who, done ? el('b', '', w.sub.score + ' / ' + w.maxScore) : khit.chip(w.mode !== 'manual' ? khit.subLabel(w.sub) : ['รอคะแนน', 'off']));
        box.append(row);
      });
      nodes.push(box);
    }
    return nodes;
  }

  // ข้อมูลรายวิชา: แสดงเฉพาะช่องที่ครูกรอก
  function renderInfo(path) {
    var c = path.course, info = path.info;
    var nodes = [khit.hero(c.color, 'ข้อมูลรายวิชา', c.title, '#course/' + c.courseId)];
    if (!info) return nodes.concat(el('p', 'mut', 'หลังบ้านยังไม่ได้อัปเดต'));
    function card(title) {
      var box = el('section', 'card');
      box.append(el('h2', '', title));
      nodes.push(box);
      return box;
    }
    var general = card('ข้อมูลทั่วไป'), list = el('dl', 'facts');
    [['กลุ่มสาระการเรียนรู้', info.learningArea], ['รหัสวิชา', c.code], ['ชื่อวิชา', c.title], ['ประเภทรายวิชา', info.courseType],
      ['ระดับชั้น', info.level], ['ภาคเรียน/ปีการศึกษา', c.term], ['หน่วยกิต', info.credits], ['ชั่วโมงทั้งรายวิชา', info.hours], ['ครูผู้สอน', c.teacherName]].forEach(function (x) {
      if (x[1] !== '') list.append(el('dt', '', x[0]), el('dd', '', String(x[1])));
    });
    general.append(list);
    if (info.about) card('คำอธิบายรายวิชา').append(el('p', 'note', info.about));
    if (info.outcomes) {
      var ul = el('ul', 'rules');
      info.outcomes.split('\n').forEach(function (line) { if (line.trim()) ul.append(el('li', '', line.trim())); });
      card('ตัวชี้วัดหรือผลการเรียนรู้').append(ul);
    }
    if (info.assessment || info.weights.length) {
      var score = card('คะแนนและการวัดผล');
      info.weights.forEach(function (w) {
        var row = el('div', 'row');
        row.append(el('span', 'who', w.name), el('b', '', w.weight + '%'));
        score.append(row);
      });
      if (info.assessment) score.append(el('p', 'note', info.assessment));
    }
    [['สมรรถนะและคุณลักษณะอันพึงประสงค์', info.competencies], ['สื่อและอุปกรณ์ที่ต้องเตรียม', info.materials], ['ติดต่อครู', info.contact]].forEach(function (x) {
      if (x[1]) card(x[0]).append(el('p', 'note', x[1]));
    });
    return nodes;
  }

  // #plan/<id> #works/<id> #scores/<id> #info/<id>
  khit.showSection = function (name, id) {
    var want = location.hash;
    $('course').replaceChildren(el('div', 'sk'));
    khit.api('myPath', { courseId: id }).then(function (r) {
      if (location.hash !== want) return;
      if (!r.ok) return $('course').replaceChildren(link('btn line', 'กลับไปหน้าแรก', '#'), el('p', 'mut', r.error));
      var nodes = name === 'info' ? renderInfo(r) : name === 'plan' ? renderPlan(r, id) : name === 'scores' ? renderScores(r, id) : khit.workList(id, r.mine);
      $('course').replaceChildren.apply($('course'), nodes);
    });
  };
})();
