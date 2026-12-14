// นักเรียน: เมนูล่าง การ์ดเรียนต่อ แผนการเรียน และคะแนน
(function () {
  var $ = khit.$, el = khit.el;
  var LAST = 'khit_last';
  var ICONS = {
    home: ['หน้าแรก', 'M3 11l9-8 9 8v10h-6v-6H9v6H3z'],
    plan: ['แผนการเรียน', 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5'],
    works: ['งานของฉัน', 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h6'],
    scores: ['คะแนน', 'M4 20V10M10 20V4M16 20v-7M22 20H2']
  };

  function link(cls, text, href) { var a = el('a', cls, text); a.href = href; return a; }

  khit.lastCourse = function (id) {
    try { if (id) localStorage.setItem(LAST, id); return localStorage.getItem(LAST) || ''; } catch (e) { return id || ''; }
  };

  // เมนูล่างชี้ไปวิชาที่เปิดล่าสุด ; ยังไม่มีวิชาไม่ต้องแสดง
  khit.nav = function (current, courseId) {
    var box = $('nav');
    box.hidden = !courseId;
    document.body.classList.toggle('navgap', !!courseId);
    if (!courseId) return box.replaceChildren();
    box.replaceChildren.apply(box, Object.keys(ICONS).map(function (k) {
      var a = link('', '', k === 'home' ? '#' : '#' + k + '/' + courseId);
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[k][1]); svg.append(p);
      a.append(svg, document.createTextNode(ICONS[k][0]));
      if (k === current) a.setAttribute('aria-current', 'page');
      return a;
    }));
  };

  function itemHref(courseId, it) {
    return it.kind === 'work' ? '#work/' + courseId + '/' + it.refId : '#lesson/' + courseId + '/' + it.itemId;
  }
  // รายการถัดไปที่ต้องเรียน: ข้อบังคับที่ยังไม่เสร็จก่อน แล้วจึงข้อเสริม
  function nextItem(path) {
    var pick = function (need) {
      for (var i = 0; i < path.units.length; i++) {
        var u = path.units[i], list = u.items.filter(function (it) { return !it.done && (!need || it.required); });
        if (list.length) return { unit: u, n: i + 1, item: list[0], left: u.items.filter(function (it) { return !it.done; }).length };
      }
      return null;
    };
    return pick(true) || pick(false);
  }
  function late(path) { return path.units.filter(function (u) { return u.late; }); }

  function planSummary(path, courseId) {
    if (!path.plan) return null;
    var p = path.plan, box = link('card planbox', '', '#plan/' + courseId), top = el('div', 'line2');
    var bad = late(path).length;
    top.append(el('b', '', p.week < 1 ? 'แผนเริ่ม ' + khit.thaiDate(p.startDate) : 'แผนของฉัน: สัปดาห์ที่ ' + p.week + (p.weeks ? ' จาก ' + p.weeks : '')),
      el('span', 'chip ' + (bad ? 'back' : 'ok'), bad ? 'ช้ากว่าแผน ' + bad + ' หน่วย' : 'ตามแผน'));
    var bar = el('div', 'progress'), fill = el('div');
    fill.style.width = path.percent + '%'; fill.style.background = path.course.color; bar.append(fill);
    box.append(top, bar, el('p', 'mut', 'เรียนแล้ว ' + path.percent + '%' + (p.endDate ? ' · สิ้นสุด ' + khit.thaiDate(p.endDate) : '')));
    return box;
  }

  // การ์ดบนหน้าแรก: แผน เรียนต่อ และงานที่ต้องส่ง
  khit.homeCards = function (path, courseId) {
    var out = [], sum = planSummary(path, courseId), next = nextItem(path);
    if (sum) out.push(sum);
    var card = el('section', 'resume');
    if (next) {
      card.append(el('p', '', 'เรียนต่อจากที่ค้างไว้ · ' + path.course.title), el('b', '', 'หน่วย ' + next.n + ': ' + next.unit.title),
        el('p', '', next.item.title + ' (เหลือ ' + next.left + ' รายการในหน่วยนี้)'), link('btn gold', 'เรียนต่อ', itemHref(courseId, next.item)));
    } else {
      card.append(el('p', '', path.course.title), el('b', '', path.units.length ? 'เรียนครบทุกรายการที่เปิดแล้ว' : 'ครูยังไม่ได้เผยแพร่บทเรียน'),
        link('btn gold', 'เปิดหน้าวิชา', '#course/' + courseId));
    }
    out.push(card);
    var todo = ((path.mine && path.mine.works) || []).filter(function (w) {
      return w.mode === 'submit' && (!w.sub || w.sub.status === 'none' || w.sub.status === 'returned');
    }).sort(function (a, b) { return (a.dueAt || '9999').localeCompare(b.dueAt || '9999'); });
    if (todo.length) {
      var box = el('section', 'card');
      box.append(el('h2', '', 'งานที่ต้องส่ง ' + todo.length + ' ชิ้น'));
      todo.slice(0, 3).forEach(function (w) {
        var row = link('row item', '', '#work/' + courseId + '/' + w.workId), who = el('div', 'who'), label = khit.subLabel(w.sub);
        who.append(el('b', '', w.title), el('p', 'mut', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : 'ไม่มีกำหนดส่ง'));
        row.append(who, el('span', 'chip ' + label[1], label[0]));
        box.append(row);
      });
      out.push(box);
    }
    return out;
  };

  function renderPlan(path, id) {
    var head = el('section', 'card course');
    head.style.borderLeftColor = path.course.color;
    head.append(el('h2', '', 'แผนการเรียนของฉัน'), el('p', 'mut', path.course.title));
    var p = path.plan;
    head.append(el('p', 'mut', p
      ? 'เริ่ม ' + khit.thaiDate(p.startDate) + (p.endDate ? ' ถึง ' + khit.thaiDate(p.endDate) : '') + (p.hours ? ' · รวม ' + p.hours + ' ชั่วโมง' : '')
      : 'ครูยังไม่ได้กำหนดแผนรายคนให้คุณ ใช้กำหนดส่งของแต่ละงาน'));
    var today = khit.today();
    var units = path.units.map(function (u, i) {
      var box = el('section', 'card'), top = el('div', 'line2');
      var state = u.complete ? ['จบแล้ว', 'ok'] : u.late ? ['เกินกำหนด', 'back'] : u.locked ? ['ยังไม่เปิด', 'off']
        : u.start && u.start > today ? ['ยังไม่ถึงช่วง', 'off'] : ['กำลังเรียน', 'wait'];
      top.append(el('b', '', 'หน่วย ' + (i + 1) + ': ' + u.title), el('span', 'chip ' + state[1], state[0]));
      var bits = [];
      if (u.fromWeek) bits.push(u.fromWeek === u.toWeek ? 'สัปดาห์ที่ ' + u.fromWeek : 'สัปดาห์ที่ ' + u.fromWeek + ' ถึง ' + u.toWeek);
      if (u.hours) bits.push(u.hours + ' ชั่วโมง');
      if (u.due) bits.push('ส่งภายใน ' + khit.thaiDate(u.due));
      bits.push('เสร็จ ' + u.done + ' จาก ' + u.count + ' รายการ');
      box.append(top, el('p', 'mut', bits.join(' · ')));
      return box;
    });
    if (!units.length) units = [el('p', 'mut', 'ครูยังไม่ได้เผยแพร่บทเรียน')];
    return [head].concat(units, [link('btn line', 'เปิดบทเรียนทั้งหมด', '#course/' + id)]);
  }

  function renderScores(path, id) {
    var r = path.mine, box = el('section', 'card');
    box.append(el('h2', '', 'คะแนน · ' + path.course.title));
    if (!r || !r.ok) { box.append(el('p', 'mut', (r && r.error) || 'หลังบ้านยังไม่ได้อัปเดต')); return [box]; }
    box.append(el('p', 'bigscore', r.earned + ' / ' + r.max), el('p', 'mut', 'คะแนนรวมของงานที่ตรวจแล้ว'));
    if (r.grade) box.append(el('p', '', 'คะแนนรวม ' + (r.grade.total === null ? '–' : r.grade.total) + ' · ผล ' + r.grade.result));
    r.works.forEach(function (w) {
      var row = link('row item', '', '#work/' + id + '/' + w.workId), who = el('div', 'who'), graded = w.sub && w.sub.status === 'graded';
      who.append(el('b', '', w.title));
      if (graded && w.sub.feedback) who.append(el('p', 'mut', 'ครู: ' + w.sub.feedback));
      var label = khit.subLabel(w.sub);
      row.append(who, graded ? el('b', '', w.sub.score + ' / ' + w.maxScore) : el('span', 'chip ' + label[1], w.mode === 'submit' ? label[0] : 'รอคะแนน'));
      box.append(row);
    });
    return [box];
  }

  // #plan/<id> #works/<id> #scores/<id>
  khit.showSection = function (name, id) {
    var want = location.hash;
    $('course').replaceChildren(el('div', 'sk'));
    khit.api('myPath', { courseId: id }).then(function (r) {
      if (location.hash !== want) return;
      if (!r.ok) return $('course').replaceChildren(link('btn line', 'กลับไปหน้าแรก', '#'), el('p', 'mut', r.error));
      var nodes = name === 'plan' ? renderPlan(r, id) : name === 'scores' ? renderScores(r, id) : [khit.workList(id, r.mine)];
      $('course').replaceChildren.apply($('course'), nodes);
    });
  };
})();
