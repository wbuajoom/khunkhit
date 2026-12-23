// นักเรียน: ภาพรวม วิชาของฉัน งานของฉัน และผลการเรียน (รวมทุกวิชา)
(function () {
  var $ = khit.$, el = khit.el, link = khit.link;

  function dot(color) { var d = el('i', 'cdot'); d.style.background = color; return d; }
  function section(title, node) { return [el('h2', '', title), node]; }
  // บล็อกของภาพรวม: order = ลำดับบนมือถือ ; col = คอลัมน์บนจอกว้าง
  function block(order, col, nodes, tone, dup) {
    var b = el('div', 'ovblock ' + col + (dup ? ' dup' : '')); // dup = ซ้ำกับของในห้อง ซ่อนในมุมมองห้อง
    if (tone) { b.style.setProperty('--t', tone); b.style.setProperty('--tx', tone.toUpperCase() === '#5CE1E6' ? '#1E1B3A' : '#fff'); } // แถบหัวข้อมีสีเฉพาะของแต่ละการ์ด
    b.style.order = String(order);
    b.append.apply(b, nodes);
    return b;
  }
  function box(cls) { return el('section', 'card ' + (cls || 'list')); }
  function two(title, sub) { var w = el('span', 'who'); w.append(el('b', '', title), el('p', 'mut', sub)); return w; }
  function localDate(ms) {
    var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  khit.localDate = localDate;
  function workState(w) {
    return w.late ? ['เลยกำหนด', 'back'] : w.returned ? ['ครูให้แก้', 'wait'] : w.doing ? ['ทำค้างอยู่', 'wait']
      : w.dueAt ? [khit.dueText(w.dueAt), 'wait'] : ['ยังไม่ส่ง', 'off'];
  }

  // เตือนฉัน: ข้อความและลิงก์ของแต่ละชนิด
  function reminder(r) {
    var w = '#work/' + r.courseId + '/' + r.workId, c = '#course/' + r.courseId;
    switch (r.kind) {
      case 'carry': return [c, r.courseTitle, r.result ? 'ค้างจาก ' + r.term + ' ผล ' + r.result + ' ต้องเรียนหรือส่งงานเพิ่ม' : 'ค้างจาก ' + r.term + ' ยังไม่จบหรือรอครูประกาศผล', ['ยังไม่จบ', 'back']];
      case 'late': return [w, r.title, r.courseTitle + ' · เลยกำหนดส่ง', ['เลยกำหนด', 'back']];
      case 'behind': return ['#plan/' + r.courseId, r.courseTitle, 'ช้ากว่าแผนที่ครูตั้งไว้', ['ช้ากว่าแผน', 'back']];
      case 'criteria': return ['#scores/' + r.courseId, r.courseTitle, 'ยังไม่ถึงเกณฑ์จบวิชา: ' + r.labels.join(', '), ['ดูเกณฑ์', 'wait']];
      case 'reply': return [w, r.title, r.courseTitle + ' · ครูตอบข้อความ ' + r.count + ' ข้อความ', ['ครูตอบแล้ว', 'ok']];
      case 'soon': return [w, r.title, r.courseTitle, [khit.dueText(r.dueAt), 'wait']];
      case 'ext': return [w, r.title, r.courseTitle + (r.approved ? ' · ครูอนุมัติให้เลื่อนส่งแล้ว' : ' · ครูไม่อนุมัติให้เลื่อน'), r.approved ? ['อนุมัติ', 'ok'] : ['ไม่อนุมัติ', 'back']];
      default: return ['#courses', r.courseTitle, 'รอครูอนุมัติเข้าเรียน', ['รออนุมัติ', 'wait']];
    }
  }

  var TYPE = { meet: ['นัดหมาย', 'ok'], work: ['ส่งงาน', 'wait'], unit: ['ถึงกำหนดหน่วย', 'off'] };
  function timelineRow(x) {
    var href = x.type === 'meet' ? '#lesson/' + x.courseId + '/' + x.itemId : x.type === 'work' ? '#work/' + x.courseId + '/' + x.workId : '#course/' + x.courseId;
    var when = khit.thaiDate(x.at.slice(0, 10)) + (x.type === 'meet' ? ' · ' + x.at.slice(11) + ' น.' : '');
    var row = link('row', '', href);
    row.append(dot(x.color), two(x.title, x.courseTitle + ' · ' + when), khit.chip(TYPE[x.type]));
    return row;
  }

  // ภาพรวมของฉัน
  khit.overview = function (h, news, invite) {
    var out = [], left = null, gridEl = null;
    var top = el('section', 'resume');
    top.append(el('p', '', 'ภาคเรียนที่ ' + h.term.key + (h.term.daysLeft !== null ? ' · เหลืออีก ' + h.term.daysLeft + ' วันก่อนจบเทอม' : '')));
    if (h.resume) {
      top.append(el('b', '', h.resume.title), el('p', '', h.resume.courseTitle),
        link('btn gold', 'เรียนต่อ', khit.itemHref(h.resume.courseId, { kind: h.resume.kind, refId: h.resume.refId, itemId: h.resume.itemId })));
    } else {
      top.append(el('b', '', h.courses.length ? 'ไม่มีบทเรียนค้างตอนนี้' : 'ยังไม่มีวิชา'), link('btn gold', h.courses.length ? 'ดูวิชาของฉัน' : 'ลงทะเบียนเรียน', '#courses'));
    }
    top.classList.add('ovtop');
    var topSlot = el('div', 'topslot');
    topSlot.append(top); out.push(topSlot);
    if (khit.homeRoom && khit.library && h.courses.length) {
      // สลับห้อง/รายการ ใช้ค่าเดียวกับหน้าวิชา ; มุมมองรายการเดิมยังเป็นทางสำรองเสมอ
      var seg = el('div', 'libseg'), holder = el('div', 'stack'), btn = el('button', 'libswitch');
      btn.type = 'button'; btn.setAttribute('role', 'switch'); btn.append(el('span', '', 'มุมมองห้องสมุด'), el('span', 'libsw-track'));
      seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'มุมมองหน้าแรก');
      var paint = function (mode) {
        khit.setLibraryMode(mode);
        btn.setAttribute('aria-checked', String(mode === 'library'));
        holder.replaceChildren.apply(holder, mode === 'library' ? [khit.homeRoom(h, news, top)] : []);
        if (mode !== 'library') topSlot.append(top); // มุมมองรายการ: การ์ดภาคเรียนอยู่คอลัมน์ขวาเหมือนเดิม
        if (gridEl) gridEl.classList.toggle('dash', mode !== 'library'); // มุมมองรายการบนจอคอมเป็นแดชบอร์ด
      };
      btn.onclick = function () { paint(btn.getAttribute('aria-checked') === 'true' ? 'list' : 'library'); };
      seg.append(btn);
      left = el('div', 'homeleft'); left.append(seg, holder);
      paint(khit.libraryMode());
    }
    if (invite) out.push(invite);
    var main = el('div', 'ovcol main'), mid = el('div', 'ovcol mid'), side = el('div', 'ovcol side');

    var rem = box();
    if (h.reminders.length) {
      h.reminders.forEach(function (r) {
        var x = reminder(r), row = link('row', '', x[0]);
        row.append(dot(r.color || '#0C8F98'), two(x[1], x[2]), khit.chip(x[3]));
        rem.append(row);
      });
    } else rem.append(el('p', 'mut', 'ตามแผนดีอยู่ ไม่มีเรื่องที่ต้องรีบทำ'));
    main.append(block(0, 'main', section('เตือนฉัน', rem), '#B3394A', true));

    if (h.timeline.length) {
      var tl = box();
      h.timeline.forEach(function (x) { tl.append(timelineRow(x)); });
      main.append(block(1, 'main', section('ไทม์ไลน์ของฉัน', tl), '#5CE1E6', true));
    }

    var nb = el('div', 'stack');
    if (news.length) news.forEach(function (a) { nb.append(khit.newsCard(a, a.courseTitle ? 'วิชา ' + a.courseTitle : 'ประกาศทั่วไป')); });
    else nb.append(el('p', 'mut', 'ยังไม่มีประกาศ'));
    side.append(block(2, 'side', section('ประกาศ', nb), '#6B3F2A', true));

    if (h.courses.length) {
      var cb = el('div', 'stack');
      h.courses.forEach(function (c) {
        var card = link('card ccard', '', '#course/' + c.courseId), line = el('div', 'line2');
        card.style.setProperty('--c', c.color);
        line.append(el('span', 'stripe'), el('b', '', c.courseTitle),
          c.complete ? (c.waiting ? khit.hourglass() : khit.tick()) : el('span', 'pct', c.percent + '%'));
        card.append(line, khit.bar(c.percent, c.color));
        if (c.carry) card.append(khit.chip(['ค้างจาก ' + c.term + (c.result ? ' · ผล ' + c.result : ''), 'back']));
        else if (c.late && !c.closed) card.append(khit.chip(['ช้ากว่าแผน', 'back']));
        if (c.closed) card.append(khit.chip(['ปิดวิชาแล้ว', 'off']));
        card.append(el('p', 'mut next', c.next ? 'ถัดไป: ' + c.next.title : c.complete ? 'เรียนครบทุกรายการที่เปิดแล้ว' : 'ครูยังไม่ได้เผยแพร่บทเรียน'));
        cb.append(card);
      });
      mid.append(block(3, 'side', section('ความคืบหน้ารายวิชา', cb), '#1B7F68', true));
    }

    var week = el('section', 'week');
    [[h.week.lessons, 'บทเรียนที่เปิดเรียน'], [h.week.works, 'งานที่ส่ง']].forEach(function (x) {
      var cell = el('div');
      cell.append(el('b', '', String(x[0])), el('p', '', x[1]));
      week.append(cell);
    });
    side.append(block(4, 'side', section('สัปดาห์นี้', week), '#5CE1E6', true));

    if (h.latest.length) {
      var res = box();
      h.latest.forEach(function (w) {
        var row = link('row', '', '#work/' + w.courseId + '/' + w.workId), who = two(w.title, w.courseTitle);
        if (w.feedback) who.append(el('p', 'mut', 'ครู: ' + w.feedback));
        row.append(dot(w.color), who, el('b', '', w.score + ' / ' + w.maxScore));
        res.append(row);
      });
      main.append(block(5, 'main', section('ผลล่าสุดจากครู', res), '#1B7F68'));
    }
    var grid = el('div', 'ovgrid');
    grid.append(main, mid, side); gridEl = grid;
    grid.classList.toggle('dash', !left || khit.libraryMode() !== 'library');
    out.push(grid);
    if (left) { var right = el('div', 'homeright'); right.append.apply(right, out); return [left, right]; }
    return out;
  };

  // วิชาของฉัน: ตรวจสอบสถานะและข้อมูลที่ลงทะเบียน (ไม่มีการถอนวิชา)
  var STATUS = { approved: ['เรียนอยู่', 'ok'], pending: ['รอครูอนุมัติ', 'wait'], rejected: ['ครูไม่อนุมัติ', 'back'] };
  function facts(e) {
    var d = e.createdAt ? ' · ส่งคำขอเมื่อ ' + khit.thaiDate(localDate(e.createdAt)) : '';
    return el('p', 'mut', e.name + ' · เลขประจำตัว ' + e.studentId + ' · ' + e.classRoom + ' เลขที่ ' + e.number + d);
  }

  function editForm(e, reload) {
    var f = el('form', 'formrow'), inputs = {};
    [['studentId', 'เลขประจำตัว (5 หลัก)', 'numeric', 5], ['name', 'ชื่อ นามสกุล', '', 120], ['classRoom', 'ชั้น/ห้อง', '', 20], ['number', 'เลขที่', 'numeric', 3]].forEach(function (k) {
      var l = el('label', 'field'), i = el('input');
      i.value = e[k[0]]; i.maxLength = k[3]; i.required = true; if (k[2]) i.inputMode = k[2];
      l.append(document.createTextNode(k[1]), i); inputs[k[0]] = i; f.append(l);
    });
    var save = el('button', 'btn', 'บันทึกข้อมูล'); save.type = 'submit';
    f.append(save);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      save.disabled = true;
      var body = { courseId: e.course.courseId };
      Object.keys(inputs).forEach(function (k) { body[k] = inputs[k].value; });
      khit.api('editEnrollment', body).then(function (r) {
        save.disabled = false;
        if (!r.ok) return khit.toast(r.error, true);
        khit.toast('แก้ข้อมูลแล้ว');
        reload();
      });
    };
    return f;
  }

  function regCard(e, reload) {
    var approved = e.status === 'approved', c = el(approved ? 'a' : 'div', 'card ccard'), st = STATUS[e.status] || [e.status, 'off'];
    c.style.setProperty('--c', e.course.color);
    c.dataset.course = e.course.courseId;
    var top = el('div', 'line2');
    top.append(el('span', 'stripe'), el('b', '', e.course.title), khit.chip(e.course.closed && approved ? ['ปิดวิชาแล้ว', 'off'] : st));
    c.append(top, el('p', 'mut', [e.course.teacherName, e.course.term].filter(Boolean).join(' · ')), facts(e));
    if (approved) {
      c.href = '#course/' + e.course.courseId;
      c.onclick = function () { khit.lastCourse(e.course.courseId); };
      return c;
    }
    if (e.status === 'rejected') c.append(el('p', 'mut', 'ตรวจข้อมูลแล้วส่งคำขอใหม่ด้วยรหัสห้องได้ที่ "ลงทะเบียนวิชาใหม่"'));
    if (e.status === 'pending') {
      var edit = null, row = el('div', 'formrow');
      row.append(
        (function () { var b = el('button', 'btn line', 'แก้ข้อมูลที่กรอก'); b.type = 'button'; b.onclick = function () {
          if (edit) { edit.remove(); edit = null; return; }
          edit = editForm(e, reload); c.append(edit);
        }; return b; })(),
        (function () { var b = el('button', 'btn line', 'ตรวจสอบสถานะ'); b.type = 'button'; b.onclick = function () { b.disabled = true; reload(); }; return b; })());
      c.append(row);
    }
    return c;
  }

  khit.coursesPage = function (list, reload, invite) {
    var out = [];
    if (invite) out.push(invite);
    if (!list.length) { out.push(el('p', 'mut', 'ยังไม่มีวิชา ขอรหัสห้องจากครูแล้วลงทะเบียนด้านบน')); return out; }
    var sorted = list.slice().sort(function (a, b) {
      var ra = a.status === 'approved' ? 1 : 0, rb = b.status === 'approved' ? 1 : 0;
      return ra - rb || String(b.course.term).localeCompare(String(a.course.term));
    });
    var groups = {};
    sorted.forEach(function (e) {
      var key = e.status === 'approved' ? 'ภาคเรียน ' + (e.course.term || 'ไม่ระบุ') : 'คำขอลงทะเบียน';
      (groups[key] = groups[key] || []).push(e);
    });
    Object.keys(groups).forEach(function (k) {
      var stack = el('div', 'stack cardgrid');
      groups[k].forEach(function (e) { stack.append(regCard(e, reload)); });
      out.push(el('h2', '', k), stack);
    });
    return out;
  };

  // งานของฉัน: งานที่ต้องส่งทุกวิชา จัดกลุ่มตามวิชา
  khit.allWorks = function (r) {
    var out = [el('h1', 'plain', 'งานของฉัน')];
    if (!r.todo.length) return out.concat(el('p', 'mut', 'ไม่มีงานค้าง เก่งมาก'));
    var groups = [], by = {};
    r.todo.forEach(function (w) {
      if (!by[w.courseId]) { by[w.courseId] = { id: w.courseId, title: w.courseTitle, color: w.color, list: [] }; groups.push(by[w.courseId]); }
      by[w.courseId].list.push(w);
    });
    var wrap = el('div', 'cardgrid');
    groups.forEach(function (g) {
      var b = box();
      g.list.forEach(function (w) {
        var row = link('row', '', '#work/' + w.courseId + '/' + w.workId);
        row.append(two(w.title, w.dueAt ? 'กำหนดส่ง ' + khit.thaiDate(w.dueAt.slice(0, 10)) : 'ไม่กำหนดวันส่ง'), khit.chip(workState(w)));
        b.append(row);
      });
      b.append(link('btn line small', 'ดูงานทั้งหมดของวิชานี้', '#works/' + g.id));
      var head = el('h2', '');
      head.append(dot(g.color), document.createTextNode(g.title));
      var one = el('div', 'stack');
      one.append(head, b);
      wrap.append(one);
    });
    out.push(wrap);
    return out;
  };

  // ผลการเรียนรวมทุกวิชา
  khit.allResults = function (r) {
    var out = [el('h1', 'plain', 'ผลการเรียน')];
    if (!r.results.length) return out.concat(el('p', 'mut', 'ยังไม่มีวิชาที่อนุมัติแล้ว'));
    var rg = el('div', 'cardgrid');
    r.results.forEach(function (x) {
      var card = link('card ccard', '', '#scores/' + x.courseId), top = el('div', 'line2');
      card.style.setProperty('--c', x.color);
      top.append(el('span', 'stripe'), el('b', '', x.courseTitle));
      if (x.grade) top.append(el('strong', 'pct', x.grade.result));
      card.append(top, el('p', 'mut', [x.teacher, x.term].filter(Boolean).join(' · ')),
        el('p', '', 'คะแนนที่ตรวจแล้ว ' + x.earned + ' / ' + x.max + ' (' + x.graded + ' จาก ' + x.total + ' งาน)'));
      if (x.grade) card.append(khit.chip([x.grade.announced ? 'ประกาศผลแล้ว' : 'ผลตอนนี้', x.grade.announced ? 'ok' : 'wait']));
      if (x.criteria) card.append(khit.chip(x.criteria.pass ? ['ผ่านเกณฑ์จบวิชา', 'ok'] : ['ยังไม่ถึงเกณฑ์ ' + x.criteria.left + ' ข้อ', 'back']));
      rg.append(card);
    });
    out.push(rg);
    return out;
  };
})();
