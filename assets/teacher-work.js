// ครู: มอบหมายงาน ตรวจงาน/ให้คะแนน และสมุดคะแนน
(function () {
  var $ = khit.$, el = khit.el;
  var courseId = '', finalMode = false;

  function button(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.onclick = function () { onClick(b); };
    return b;
  }
  function link(cls, text, href) { var a = el('a', cls, text); a.href = href; return a; }
  function field(label, input, wide) {
    var l = el('label', 'field' + (wide ? ' wide' : ''));
    l.append(document.createTextNode(label), input);
    return l;
  }
  function input(value, mode, max) {
    var i = el('input');
    i.value = value === undefined || value === null ? '' : value;
    if (mode) i.inputMode = mode; if (max) i.maxLength = max;
    return i;
  }
  function select(options, value) {
    var s = el('select');
    options.forEach(function (o) { var n = el('option', '', o[1]); n.value = o[0]; s.append(n); });
    s.value = value;
    return s;
  }
  function check(text, on) {
    var l = el('label', 'check'), c = el('input');
    c.type = 'checkbox'; c.checked = on;
    l.append(c, document.createTextNode(text));
    return { box: l, input: c };
  }

  function send(action, body, b, done, after) {
    if (b) b.disabled = true;
    body.courseId = courseId;
    return khit.api(action, body).then(function (r) {
      if (b) b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      if (done) khit.toast(done);
      after(r);
    });
  }

  // โหลดข้อมูลแล้ววาด เฉพาะเมื่อยังอยู่หน้าเดิม
  function load(action, body, draw) {
    var want = location.hash;
    body.courseId = courseId;
    khit.api(action, body).then(function (r) {
      if (location.hash !== want) return;
      if (!r.ok) return $('content').replaceChildren(el('p', 'mut', r.error));
      if (r.course) khit.setCourse(r.course);
      draw(r);
    });
  }
  function show(nodes) { $('content').replaceChildren.apply($('content'), nodes); }

  function title(text, side) {
    var head = el('div', 'head');
    head.append(el('h1', '', text));
    if (side) head.append(side);
    return head;
  }

  // ---------- รายการงาน และฟอร์มมอบหมาย ----------
  function workForm(categories, work, done) {
    var f = el('form', 'card formrow');
    var name = input(work && work.title, '', 160); name.required = true;
    var detail = el('textarea'); detail.rows = 4; detail.maxLength = 3000; detail.value = work ? work.detail : '';
    var max = input(work ? work.maxScore : 10, 'decimal', 7); max.required = true;
    var mode = select([['submit', 'นักเรียนส่งภาพ'], ['manual', 'ครูกรอกคะแนนเอง (เช่น สอบปฏิบัติ)']], work ? work.mode : 'submit');
    var cat = select([['', 'ไม่ระบุ']].concat(categories.map(function (c) { return [c.id, c.name]; })), work ? work.categoryId : (categories[0] ? categories[0].id : ''));
    var hasDue = check('มีกำหนดส่ง', !!(work && work.dueAt));
    var due = khit.whenPicker('กำหนดส่ง', work && work.dueAt, 23, 59);
    var pub = check('เผยแพร่ให้นักเรียนเห็น', work ? work.published : true);
    due.box.hidden = !hasDue.input.checked;
    hasDue.input.onchange = function () { due.box.hidden = !hasDue.input.checked; };
    var save = el('button', 'btn', work ? 'บันทึกงาน' : 'มอบหมายงาน'); save.type = 'submit';
    f.append(el('h2', 'wide', work ? 'แก้ไขงาน' : 'สร้างใบงานใหม่'), field('ชื่องาน', name, true), field('คำสั่งงาน', detail, true),
      field('คะแนนเต็ม', max), field('วิธีรับงาน', mode));
    if (categories.length) f.append(field('หมวดคะแนน', cat));
    f.append(hasDue.box, due.box, pub.box, save);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      send('saveWork', {
        workId: work ? work.workId : '', title: name.value, detail: detail.value, maxScore: max.value.trim(), mode: mode.value,
        categoryId: cat.value, dueAt: hasDue.input.checked ? due.value() : '', published: pub.input.checked
      }, save, 'บันทึกแล้ว', done);
    };
    return f;
  }

  function drawWorks(r) {
    var list = el('section', 'card list');
    list.append(el('h2', '', 'งานที่มอบหมาย'));
    if (!r.works.length) list.append(el('p', 'mut', 'ยังไม่มีงาน สร้างใบงานแรกด้านล่าง'));
    r.works.forEach(function (w) {
      var row = link('row item', '', '#work/' + courseId + '/' + w.workId), who = el('span', 'who'), text = el('span'), side = el('span', 'acts');
      text.append(el('b', '', w.title), el('p', 'mut', [w.maxScore + ' คะแนน', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : '',
        w.mode === 'manual' ? 'ครูกรอกคะแนน' : '', 'ให้คะแนนแล้ว ' + w.graded + ' จาก ' + r.students + ' คน'].filter(Boolean).join(' · ')));
      who.append(text);
      if (w.waiting) side.append(el('span', 'chip wait', 'รอตรวจ ' + w.waiting));
      if (!w.published) side.append(el('span', 'chip off', 'ฉบับร่าง'));
      row.append(who, side);
      list.append(row);
    });
    show([title('งาน'), list, workForm(r.categories, null, function () { load('works', {}, drawWorks); })]);
  }

  // ---------- งานหนึ่งชิ้น: ตรวจและให้คะแนน ----------
  function drawWork(workId, enrollId) {
    load('workDetail', { workId: workId }, function (r) {
      load('works', {}, function (all) {
        var reviewing = r.students.filter(function (s) { return s.enrollId === enrollId && s.sub && s.sub.photoCount; })[0];
        if (reviewing) return drawReview(r, reviewing, workId);
        var w = r.work, inputs = [];
        var info = el('section', 'card');
        info.append(el('h2', '', w.title), el('p', 'mut', w.maxScore + ' คะแนน' + (w.dueAt ? ' · ส่งภายใน ' + khit.thaiWhen(w.dueAt) : '')));
        if (w.detail) info.append(el('p', 'note', w.detail));
        var table = el('section', 'card list');
        table.append(el('h2', '', 'คะแนนนักเรียน'));
        if (!r.students.length) table.append(el('p', 'mut', 'ยังไม่มีนักเรียนในห้อง'));
        r.students.forEach(function (s) {
          var row = el('div', 'row wrap'), who = el('div', 'who'), side = el('div', 'acts');
          who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number + ' · ' + s.studentId));
          var score = input(s.sub ? s.sub.score : '', 'decimal', 7);
          score.className = 'score'; score.setAttribute('aria-label', 'คะแนนของ ' + s.name);
          var before = score.value;
          inputs.push(function () { return score.value.trim() === before ? null : { enrollId: s.enrollId, score: score.value.trim() }; });
          side.append(khit.chip(khit.subLabel(s.sub)), score);
          if (s.sub && s.sub.photoCount) side.append(link('btn tonal small', 'ดูงาน', '#work/' + courseId + '/' + workId + '/' + s.enrollId));
          row.append(who, side);
          table.append(row);
        });
        if (r.students.length) {
          var all_ = button('btn add', 'บันทึกคะแนนที่แก้', function (b) {
            var rows = inputs.map(function (f) { return f(); }).filter(Boolean);
            if (!rows.length) return khit.toast('ยังไม่มีคะแนนที่เปลี่ยน');
            send('grade', { workId: workId, rows: rows }, b, 'บันทึกแล้ว', function () { drawWork(workId); });
          });
          all_.style.alignSelf = 'flex-start';
          table.append(all_);
        }
        var del = khit.confirmButton('ลบงานนี้', 'ยืนยันลบงานและคะแนนทั้งหมด', function (b) {
          send('deleteWork', { workId: workId }, b, 'ลบแล้ว', function () { location.hash = 'works/' + courseId; });
        });
        del.style.alignSelf = 'flex-start';
        show([title('ตรวจงาน', link('btn line small', 'กลับไปรายการงาน', '#works/' + courseId)), info, table,
          workForm(all.categories, w, function () { drawWork(workId); }), del]);
      });
    });
  }

  // หน้าตรวจทีละคน: รูปงานซ้าย ให้คะแนนขวา
  function drawReview(r, s, workId) {
    var w = r.work, list = r.students.filter(function (x) { return x.sub && x.sub.photoCount; });
    var at = list.indexOf(s), base = '#work/' + courseId + '/' + workId;
    function step(label, to) {
      if (!to) { var b = el('button', 'btn line small', label); b.disabled = true; return b; }
      return link('btn line small', label, base + '/' + to.enrollId);
    }
    var nav = el('div', 'acts');
    nav.append(step('ก่อนหน้า', list[at - 1]), el('span', 'mut', (at + 1) + ' จาก ' + list.length), step('ถัดไป', list[at + 1]),
      link('btn line small', 'ดูรายชื่อทั้งหมด', base));
    var left = el('section', 'card viewer');
    left.append(khit.photos(s.sub));
    var panel = el('section', 'card');
    panel.append(el('h2', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number), khit.chip(khit.subLabel(s.sub)));
    if (w.detail) panel.append(el('p', 'mut note', 'คำสั่งงาน: ' + w.detail));
    if (s.sub.note) panel.append(el('p', 'note', 'ข้อความจากนักเรียน: ' + s.sub.note));
    var score = input(s.sub.score, 'decimal', 7);
    var msg = el('textarea'); msg.rows = 3; msg.maxLength = 500; msg.value = s.sub.feedback;
    function submit(decision, b) {
      var row = { enrollId: s.enrollId, score: score.value.trim(), feedback: msg.value };
      if (decision) row.decision = decision;
      else if (row.score === '') return khit.toast('ใส่คะแนนก่อน', true);
      send('grade', { workId: workId, rows: [row] }, b, decision ? 'ส่งคืนแล้ว' : 'บันทึกคะแนนแล้ว', function () {
        var next = list[at + 1];
        var hash = next ? base + '/' + next.enrollId : base;
        if (location.hash === hash) drawWork(workId, next && next.enrollId); else location.hash = hash;
      });
    }
    panel.append(field('คะแนน (เต็ม ' + w.maxScore + ')', score), field('ข้อความถึงนักเรียน', msg),
      button('btn full', list[at + 1] ? 'ให้คะแนนและไปคนถัดไป' : 'บันทึกคะแนน', function (b) { submit('', b); }),
      button('btn danger full', 'ส่งกลับให้แก้', function (b) { submit('returned', b); }));
    var grid = el('div', 'cols wide-left');
    grid.append(left, panel);
    show([title(w.title, nav), grid]);
  }

  // ---------- สมุดคะแนนและเกรด ----------
  function settings(r) {
    var cfg = r.config, box = el('details', 'card');
    box.append(el('summary', 'text', 'ตั้งค่าหมวดคะแนนและเกณฑ์เกรด'));
    var f = el('form', 'formrow'), cats = el('div', 'wide'), rows = [];
    function addCat(c) {
      var line = el('div', 'formrow catrow'), name = input(c && c.name, '', 60), weight = input(c && c.weight, 'decimal', 5);
      var item = { id: c ? c.id : '', name: name, weight: weight };
      rows.push(item);
      line.append(field('ชื่อหมวด', name), field('น้ำหนัก (%)', weight),
        button('btn line small', 'เอาออก', function () { rows.splice(rows.indexOf(item), 1); line.remove(); }));
      cats.append(line);
    }
    cfg.categories.forEach(addCat);
    var type = select([['grade', 'เกรด 4 ถึง 0'], ['passfail', 'ผ่าน / ไม่ผ่าน (ผ, มผ)']], cfg.type);
    var passMin = input(cfg.passMin, 'decimal', 5);
    var passField = field('คะแนนผ่านขั้นต่ำ (%)', passMin);
    var scheme = el('div', 'formrow wide');
    var mins = cfg.scheme.filter(function (s) { return s.gp > 0; }).map(function (s) {
      var i = input(s.minScore, 'decimal', 5);
      var l = field('เกรด ' + s.gp + ' ตั้งแต่', i); l.classList.add('gp');
      scheme.append(l);
      return i;
    });
    function sync() { scheme.hidden = type.value !== 'grade'; passField.hidden = type.value !== 'passfail'; }
    type.onchange = sync; sync();
    var show_ = check('ให้นักเรียนเห็นคะแนนรวมและเกรด', cfg.showGrade);
    var save = el('button', 'btn', 'บันทึกการตั้งค่า'); save.type = 'submit';
    f.append(el('p', 'mut wide', 'หมวดคะแนน (ไม่ใส่ก็ได้ ระบบจะรวมคะแนนดิบทุกงาน) ถ้าใส่ น้ำหนักต้องรวม 100'), cats,
      button('btn line', 'เพิ่มหมวด', function () { addCat(); }), field('รูปแบบผลการเรียน', type), passField, scheme, show_.box, save);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      send('saveGradeConfig', { config: {
        categories: rows.map(function (x) { return { id: x.id, name: x.name.value, weight: Number(x.weight.value) }; }),
        type: type.value, passMin: Number(passMin.value), mins: mins.map(function (i) { return Number(i.value); }), showGrade: show_.input.checked
      } }, save, 'บันทึกแล้ว', drawGrades);
    };
    box.append(f);
    return box;
  }

  function gradeTable(r) {
    var box = el('section', 'card');
    var mode = check('โหมดตัดเกรด (นับทุกงาน งานที่ไม่มีคะแนนเป็น 0)', finalMode);
    mode.input.onchange = function () { finalMode = mode.input.checked; drawGrades(); };
    box.append(el('h2', '', finalMode ? 'ผลตัดเกรด' : 'คะแนนระหว่างเทอม'), mode.box);
    if (r.uncategorized.length) box.append(el('p', 'warn', 'งานที่ยังไม่ระบุหมวด จึงยังไม่ถูกนับ: ' + r.uncategorized.join(', ')));
    if (!r.rows.length) { box.append(el('p', 'mut', 'ยังไม่มีนักเรียนในห้อง')); return box; }
    var wrap = el('div', 'tablewrap'), t = el('table'), head = el('tr');
    ['นักเรียน'].concat(r.config.categories.map(function (c) { return c.name + ' (' + c.weight + ')'; }), ['รวม', 'ขาดงาน', 'ผล', 'กำหนดเอง'])
      .forEach(function (h) { head.append(el('th', '', h)); });
    t.append(head);
    r.rows.forEach(function (s) {
      var tr = el('tr'), who = el('td');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number));
      tr.append(who);
      s.cats.forEach(function (c) { tr.append(el('td', '', c === null ? '–' : String(c))); });
      tr.append(el('td', '', s.total === null ? '–' : String(s.total)), el('td', '', String(s.missing)));
      var res = el('td'); res.append(el('b', '', s.result)); tr.append(res);
      var opts = r.config.type === 'passfail' ? ['', 'ร', 'มส', 'ผ', 'มผ'] : ['', 'ร', 'มส'];
      if (s.override && opts.indexOf(s.override) < 0) opts.push(s.override);
      var ov = select(opts.map(function (o) { return [o, o || 'ตามคะแนน']; }), s.override);
      ov.setAttribute('aria-label', 'กำหนดผลของ ' + s.name);
      ov.onchange = function () { send('setOverride', { enrollId: s.enrollId, override: ov.value }, ov, 'บันทึกแล้ว', drawGrades); };
      var td = el('td'); td.append(ov); tr.append(td);
      t.append(tr);
    });
    wrap.append(t); box.append(wrap);
    return box;
  }

  function drawGrades() {
    load('gradeBook', { final: finalMode }, function (r) {
      var open = !!$('content').querySelector('details[open]');
      var set = settings(r); set.open = open;
      show([title('สมุดคะแนน'), gradeTable(r), set]);
    });
  }

  khit.showWork = function (part) {
    if (courseId !== part[1]) finalMode = false;
    courseId = part[1];
    $('content').replaceChildren(el('div', 'sk'));
    if (part[0] === 'works') load('works', {}, drawWorks);
    else if (part[0] === 'work') drawWork(part[2], part[3]);
    else drawGrades();
  };
})();
