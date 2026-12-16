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
    var l = el('label', 'check sw'), c = el('input');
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
  function show(nodes) { nodes = nodes.filter(Boolean); $('content').replaceChildren.apply($('content'), nodes); }

  function title(text, side) {
    var head = el('div', 'head');
    head.append(el('h1', '', text));
    if (side) head.append(side);
    return head;
  }

  // ---------- รายการงาน และฟอร์มมอบหมาย ----------
  // kind = 'quiz' แบบทดสอบ ; อื่น ๆ = ใบงาน/งาน
  function workForm(categories, work, done, kind, started) {
    var quiz = kind === 'quiz', f = el('form', 'card fgrid'), main = el('div', 'formrow fmain'), side = el('aside', 'formrow fside');
    var name = input(work && work.title, '', 160); name.required = true;
    var detail = el('textarea'); detail.rows = quiz ? 2 : 4; detail.maxLength = 3000; detail.value = work ? work.detail : '';
    var cat = select([['', 'ไม่ระบุ']].concat(categories.map(function (c) { return [c.id, c.name]; })), work ? work.categoryId : (categories[0] ? categories[0].id : ''));
    var hasDue = check('มีกำหนดส่ง', !!(work && work.dueAt));
    var due = khit.whenPicker('กำหนดส่ง', work && work.dueAt, 23, 59);
    var pub = check('เผยแพร่ให้นักเรียนเห็น', work ? work.published : true);
    var graded = check('นับคะแนนในสมุดคะแนน (ปิดสำหรับสอบก่อนเรียน/งานฝึกหัด: ทำได้แต่ไม่รวมคะแนนรวม เกณฑ์จบวิชา และรายงาน)', work ? work.counted !== false : true);
    due.box.hidden = !hasDue.input.checked;
    hasDue.input.onchange = function () { due.box.hidden = !hasDue.input.checked; };
    var save = el('button', 'btn', work ? 'บันทึกงาน' : quiz ? 'สร้างแบบทดสอบ' : 'มอบหมายงาน'); save.type = 'submit';
    f.append(el('h2', 'fhead', work ? (quiz ? 'แก้ไขแบบทดสอบ' : 'แก้ไขงาน') : quiz ? 'สร้างแบบทดสอบใหม่' : 'สร้างใบงานใหม่'));
    main.append(
      field(quiz ? 'ชื่อแบบทดสอบ' : 'ชื่องาน', name, true), field(quiz ? 'คำชี้แจง' : 'คำสั่งงาน', detail, true));
    var max, mode, editor, extra;
    if (quiz) {
      var set = (work && work.quiz) || { minutes: 0, leave: 'limit', maxLeaves: 2, shuffle: true };
      editor = khit.blockEditor('quiz', work ? work.blocks : [], started);
      var minutes = input(set.minutes || '', 'numeric', 3); minutes.placeholder = 'ไม่จำกัด';
      var leave = select([['limit', 'เตือน แล้วส่งให้เมื่อออกครบจำนวน'], ['strict', 'เข้มงวด ออกครั้งเดียวส่งทันที'], ['warn', 'บันทึกไว้อย่างเดียว ไม่ส่งให้']], set.leave);
      var times = input(set.maxLeaves, 'numeric', 2);
      var timesField = field('จำนวนครั้งที่ออกได้ก่อนส่ง', times);
      leave.onchange = function () { timesField.hidden = leave.value !== 'limit'; }; leave.onchange();
      var shuffle = check('สลับลำดับข้อและตัวเลือกของแต่ละคน', set.shuffle);
      main.append(editor.node);
      side.append(field('จับเวลา (นาที)', minutes), field('เมื่อนักเรียนออกจากหน้าข้อสอบ', leave), timesField, shuffle.box);
      extra = function () { return { mode: 'quiz', blocks: editor.value(), settings: { minutes: minutes.value.trim(), leave: leave.value, maxLeaves: times.value.trim(), shuffle: shuffle.input.checked } }; };
    } else {
      max = input(work ? work.maxScore : 10, 'decimal', 7); max.required = true;
      mode = select([['submit', 'นักเรียนส่งในระบบ'], ['manual', 'ครูกรอกคะแนนเอง (เช่น สอบปฏิบัติ)']], work ? work.mode : 'submit');
      editor = khit.blockEditor('submit', work ? work.blocks : [], started);
      mode.onchange = function () { editor.node.hidden = mode.value !== 'submit'; }; mode.onchange();
      side.append(field('คะแนนเต็ม', max), field('วิธีรับงาน', mode));
      main.append(editor.node);
      extra = function () {
        var out = { mode: mode.value, maxScore: max.value.trim() };
        if (mode.value === 'submit' && !started) out.blocks = editor.value();
        return out;
      };
    }
    if (categories.length) side.append(field('หมวดคะแนน', cat));
    side.append(hasDue.box, due.box, pub.box, graded.box, save);
    side.prepend(el('h3', '', quiz ? 'ตั้งค่าแบบทดสอบ' : 'ตั้งค่าใบงาน'));
    f.append(main, side);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var body = Object.assign({ workId: work ? work.workId : '', title: name.value, detail: detail.value,
        categoryId: cat.value, dueAt: hasDue.input.checked ? due.value() : '', published: pub.input.checked, counted: graded.input.checked }, extra());
      if (quiz && started) body.blocks = work.blocks; // คำถามล็อกแล้ว ส่งของเดิม
      send('saveWork', body, save, 'บันทึกแล้ว', done);
    };
    return f;
  }

  function workMeta(w) {
    return [w.quiz ? w.quiz.count + ' ข้อ' : '', w.maxScore + ' คะแนน', w.quiz && w.quiz.minutes ? w.quiz.minutes + ' นาที' : '',
      w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : '', w.mode === 'manual' ? 'ครูกรอกคะแนน' : ''].filter(Boolean);
  }

  var newKind = 'submit';
  // target = {unitId} เมื่อกดมาจากหน้าเนื้อหา: สร้างเสร็จแล้วใส่ในหน่วยนั้นให้เลย
  var target = null;
  function drawWorks(r) {
    var into = target;
    var list = el('section', 'card list sticky scroll');
    list.append(el('h2', '', 'คลังใบงานและแบบทดสอบ'));
    if (!r.works.length) list.append(el('p', 'mut', 'ยังไม่มีงาน เริ่มสร้างได้ที่ช่องสร้างใบงาน/แบบทดสอบ'));
    r.works.forEach(function (w) {
      var row = link('row item', '', '#work/' + courseId + '/' + w.workId), who = el('span', 'who'), text = el('span'), side = el('span', 'acts');
      text.append(el('b', '', w.title), el('p', 'mut', workMeta(w).concat('ให้คะแนนแล้ว ' + w.graded + ' จาก ' + r.students + ' คน').join(' · ')));
      who.append(text);
      if (w.mode === 'quiz') side.append(el('span', 'chip', 'แบบทดสอบ'));
      if (w.waiting) side.append(el('span', 'chip wait', 'รอตรวจ ' + w.waiting));
      if (w.counted === false) side.append(el('span', 'chip off', 'ไม่นับคะแนน'));
      if (!w.published) side.append(el('span', 'chip off', 'ฉบับร่าง'));
      row.append(who, side);
      list.append(row);
    });
    var pills = el('div', 'pills'), holder = el('div', 'stack');
    var done = function (res) {
      if (!into) return load('works', {}, drawWorks);
      send('saveItem', { unitId: into.unitId, kind: 'work', refId: res.workId, required: true }, null, 'ใส่ในหน่วยแล้ว', function () { location.hash = 'content/' + courseId; });
    };
    function pick(kind) {
      newKind = kind;
      Array.prototype.forEach.call(pills.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.kind === kind)); });
      holder.replaceChildren(workForm(r.categories, null, done, kind));
    }
    [['submit', 'สร้างใบงาน', 'clipboard-pen'], ['quiz', 'สร้างแบบทดสอบ', 'list-checks']].forEach(function (k) {
      var b = button('btn', k[1], function () { pick(k[0]); }); b.dataset.kind = k[0]; b.prepend(khit.icon(k[2])); pills.append(b);
    });
    pick(newKind);
    var head = title('สร้างใบงาน/แบบทดสอบ');
    // คอมพิวเตอร์: คลังอยู่ซ้าย ตัวสร้างอยู่ขวา ; มือถือเรียงลงมา
    var maker = el('div', 'stack');
    maker.append(el('p', 'zonelabel', 'เลือกประเภทที่จะสร้าง'), pills, holder);
    if (!into) { var cols = el('div', 'cols lib-left'); cols.append(list, maker); return show([head, cols]); }
    // มาจากหน้าเนื้อหา: แสดงฟอร์มสร้างก่อน
    var note = el('div', 'warn', 'สร้างเสร็จแล้วจะใส่ใน' + (khit.pendingUnit || 'หน่วยที่เลือก') + ' ให้อัตโนมัติ ');
    note.append(link('', 'ยกเลิก', '#content/' + courseId));
    show([head, note, maker]);
  }

  // ---------- งานหนึ่งชิ้น: ตรวจและให้คะแนน ----------
  function drawWork(workId, enrollId) {
    load('workDetail', { workId: workId, enrollId: enrollId || '' }, function (r) {
      load('works', {}, function (all) {
        var w = r.work, quiz = w.mode === 'quiz', inputs = [];
        var reviewing = r.students.filter(function (s) { return s.enrollId === enrollId && s.sub && (quiz ? s.review : s.sub.hasContent); })[0];
        if (reviewing) return quiz ? drawAnswers(r, reviewing, workId) : drawReview(r, reviewing, workId);
        var info = el('section', 'card');
        info.append(el('h2', '', w.title), el('p', 'mut', workMeta(w).join(' · ')));
        if (w.detail) info.append(el('p', 'note', w.detail));
        if (w.mode !== 'manual') info.append(button('btn line small', 'พิมพ์ใบงานเปล่า', function () { khit.printBlank(w, khit.$('hello').textContent); }));
        if (quiz) {
          var key = check('ให้นักเรียนเห็นเฉลยและข้อที่ถูกผิด (เปิดเมื่อทุกคนทำเสร็จแล้ว)', w.quiz.showKey);
          key.input.onchange = function () { send('quizControl', { workId: workId, cmd: 'key', show: key.input.checked }, key.input, 'บันทึกแล้ว', function () {}); };
          info.append(key.box);
        }
        var stat = null;
        if (r.analysis && r.analysis.some(function (a) { return a.n > 0; })) {
          stat = el('section', 'card list');
          stat.append(el('h2', '', 'สรุปรายข้อ'), el('p', 'mut', 'ร้อยละของนักเรียนที่ได้คะแนนเต็มในแต่ละข้อ เรียงจากข้อที่ผิดมากที่สุด'));
          r.analysis.filter(function (a) { return a.n > 0; }).sort(function (a, b) { return a.correctPct - b.correctPct; }).forEach(function (a) {
            var row = el('div', 'row'), who = el('span', 'who');
            who.append(el('b', '', 'ข้อ ' + a.no), el('p', 'mut', a.text));
            row.append(who, el('b', '', a.correctPct + '% (' + a.n + ' คน)'));
            stat.append(row);
          });
        }
        var table = el('section', 'card list');
        table.append(el('h2', '', 'คะแนนนักเรียน'));
        if (!r.students.length) table.append(el('p', 'mut', 'ยังไม่มีนักเรียนในห้อง'));
        var redraw = function () { drawWork(workId); };
        r.students.forEach(function (s) {
          var row = el('div', 'row wrap'), who = el('div', 'who'), side = el('div', 'acts'), a = s.attempt;
          who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number + ' · ' + s.studentId));
          if (a) {
            var bits = [a.minutes ? 'ใช้เวลา ' + a.minutes + ' นาที' : '', a.leaves ? 'ออกจากหน้า ' + a.leaves + ' ครั้ง' : '',
              a.resumes ? 'เปิดทำต่อ ' + a.resumes + ' ครั้ง' : '', { leave: 'ระบบส่งให้เพราะออกจากหน้า', time: 'หมดเวลา', teacher: 'ครูส่งแทน' }[a.reason],
              a.tries ? 'เปิดให้ทำใหม่แล้ว ' + a.tries + ' ครั้ง' : ''].filter(Boolean);
            if (bits.length) who.append(el('p', a.leaves ? 'mut red' : 'mut', bits.join(' · ')));
          }
          var score = input(s.sub ? s.sub.score : '', 'decimal', 7);
          score.className = 'score'; score.setAttribute('aria-label', 'คะแนนของ ' + s.name);
          var before = score.value;
          inputs.push(function () { return score.value.trim() === before ? null : { enrollId: s.enrollId, score: score.value.trim() }; });
          side.append(khit.chip(khit.subLabel(s.sub)));
          if (s.msgs || r.chat) side.append(link(s.msgUnread ? 'btn small' : 'btn tonal small', s.msgUnread ? 'ข้อความใหม่ ' + s.msgUnread : 'ข้อความ', '#chat/' + courseId + '/' + workId + '/' + s.enrollId));
          var doing = s.sub && s.sub.status === 'doing';
          if (!doing) side.append(score);
          if (quiz && s.sub && s.sub.status === 'graded') side.append(link('btn tonal small', 'ดูคำตอบ', '#work/' + courseId + '/' + workId + '/' + s.enrollId));
          if (!quiz && s.sub && s.sub.hasContent) side.append(link('btn tonal small', 'ดูงาน', '#work/' + courseId + '/' + workId + '/' + s.enrollId));
          if (quiz && doing) {
            var fin = khit.confirmButton('ส่งแทน', 'ยืนยันส่งคำตอบที่บันทึกไว้', function (b) { send('quizControl', { workId: workId, enrollId: s.enrollId, cmd: 'finish' }, b, 'ส่งแล้ว', redraw); });
            fin.classList.add('small'); side.append(fin);
          }
          if (quiz && s.sub && s.sub.status !== 'none') {
            var again = khit.confirmButton('เปิดให้ทำใหม่', 'ยืนยัน ลบคำตอบเดิม', function (b) { send('quizControl', { workId: workId, enrollId: s.enrollId, cmd: 'reset' }, b, 'เปิดให้ทำใหม่แล้ว', redraw); });
            again.classList.add('small'); side.append(again);
          }
          row.append(who, side);
          table.append(row);
        });
        if (r.students.length) {
          var all_ = button('btn add', 'บันทึกคะแนนที่แก้', function (b) {
            var rows = inputs.map(function (f) { return f(); }).filter(Boolean);
            if (!rows.length) return khit.toast('ยังไม่มีคะแนนที่เปลี่ยน');
            send('grade', { workId: workId, rows: rows }, b, 'บันทึกแล้ว', redraw);
          });
          all_.style.alignSelf = 'flex-start';
          table.append(all_);
        }
        var graded = r.students.some(function (s) { return s.sub && s.sub.status === 'graded'; });
        var regrade = quiz && (r.started || graded) ? regradeForm(w, redraw) : null;
        var del = khit.confirmButton('ลบงานนี้', 'ยืนยันลบงานและคะแนนทั้งหมด', function (b) {
          send('deleteWork', { workId: workId }, b, 'ลบแล้ว', function () { location.hash = 'works/' + courseId; });
        });
        del.style.alignSelf = 'flex-start';
        show([title(quiz ? 'ผลแบบทดสอบ' : 'ตรวจงาน', link('btn line small', 'กลับไปรายการงาน', '#works/' + courseId)), info, stat, table,
          workForm(all.categories, w, redraw, w.mode, r.started)].concat(regrade || [], del));
      });
    });
  }

  // แก้เฉลยแล้วตรวจใหม่ทั้งห้อง (แก้ได้เฉพาะเฉลย คำถามคงเดิม)
  function regradeForm(w, redraw) {
    var box = el('details', 'card'), f = el('form', 'stack'), read = [];
    box.append(el('summary', 'text', 'แก้เฉลยแล้วตรวจใหม่'));
    w.blocks.forEach(function (q, i) {
      var item = el('div', 'keyrow'), key = null;
      item.append(el('b', '', (i + 1) + '. ' + q.text));
      if (q.type === 'mcq') {
        key = select(q.options.map(function (o, k) { return [String(k), o]; }), String(q.correct));
        item.append(field('ตัวเลือกที่ถูก', key, true));
      } else if (q.type === 'tf') {
        key = select([['true', 'ถูก'], ['false', 'ผิด']], String(q.correct));
        item.append(field('เฉลย', key, true));
      } else if (q.type === 'fill') {
        key = el('textarea'); key.rows = 2; key.value = q.answers.join('\n');
        item.append(field('คำตอบที่ถูก (บรรทัดละ 1 คำ)', key, true));
      }
      var free = check('ให้คะแนนข้อนี้ทุกคน', q.free === true);
      item.append(free.box);
      f.append(item);
      read.push(function (keys) {
        var k = { free: free.input.checked };
        if (q.type === 'mcq') k.correct = Number(key.value);
        if (q.type === 'tf') k.correct = key.value === 'true';
        if (q.type === 'fill') k.answers = key.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        keys[q.id] = k;
      });
    });
    var go = khit.confirmButton('ตรวจใหม่ทั้งห้อง', 'ยืนยัน คะแนนจะเปลี่ยนตามเฉลยใหม่', function (b) {
      var keys = {};
      read.forEach(function (fn) { fn(keys); });
      b.disabled = true;
      khit.api('regradeQuiz', { courseId: courseId, workId: w.workId, keys: keys }).then(function (res) {
        b.disabled = false;
        if (!res.ok) return khit.toast(res.error, true);
        khit.toast('ตรวจใหม่แล้ว คะแนนเปลี่ยน ' + res.changed + ' คน' + (res.kept ? ' (ไม่ทับคะแนนที่ครูแก้เอง ' + res.kept + ' คน)' : ''));
        redraw();
      });
    });
    f.onsubmit = function (ev) { ev.preventDefault(); };
    f.append(go);
    box.append(f);
    return box;
  }

  function drawAnswers(r, s, workId) {
    var head = el('section', 'card');
    head.append(el('h2', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number + ' · ' + s.sub.score + ' / ' + r.work.maxScore + ' คะแนน'));
    var qlist = r.students.filter(function (x) { return x.sub && x.review; }), qat = qlist.indexOf(s), qbase = '#work/' + courseId + '/' + workId;
    var qnav = el('div', 'acts');
    function qstep(label, to) {
      if (!to) { var b = el('button', 'btn line small', label); b.disabled = true; return b; }
      return link('btn line small', label, qbase + '/' + to.enrollId);
    }
    qnav.append(qstep('ก่อนหน้า', qlist[qat - 1]), el('span', 'mut', (qat + 1) + ' จาก ' + qlist.length), qstep('ถัดไป', qlist[qat + 1]), link('btn line small', 'ดูรายชื่อทั้งหมด', qbase));
    show([title(r.work.title, qnav), head, khit.reviewList(s.review)]);
  }

  // หน้าตรวจทีละคน: ผลงานซ้าย ให้คะแนนขวา
  function drawReview(r, s, workId) {
    var w = r.work, list = r.students.filter(function (x) { return x.sub && x.sub.hasContent; });
    var at = list.indexOf(s), base = '#work/' + courseId + '/' + workId;
    // คนถัดไปที่ยังไม่ตรวจ (วนจากคนปัจจุบันไปข้างหน้า แล้วย้อนกลับมาต้นรายการ)
    function waiting(x) { return x !== s && x.sub.status === 'submitted'; }
    var todo = list.slice(at + 1).concat(list.slice(0, at)).filter(waiting), nextTodo = todo[0];
    var left_ = list.filter(function (x) { return x.sub.status === 'submitted'; }).length;
    function step(label, to) {
      if (!to) { var b = el('button', 'btn line small', label); b.disabled = true; return b; }
      return link('btn line small', label, base + '/' + to.enrollId);
    }
    var nav = el('div', 'acts');
    nav.append(step('ก่อนหน้า', list[at - 1]), el('span', 'mut', (at + 1) + ' จาก ' + list.length + ' · รอตรวจ ' + left_), step('ถัดไป', list[at + 1]),
      link('btn line small', 'ดูรายชื่อทั้งหมด', base));
    var left = el('section', 'card viewer');
    khit.answerView(w.blocks, s.answers, s.sub).forEach(function (n) { left.append(n); });
    if (s.sub.photoCount) left.append(khit.photos(s.sub));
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
        var next = nextTodo || list[at + 1];
        var hash = next ? base + '/' + next.enrollId : base;
        if (location.hash === hash) drawWork(workId, next && next.enrollId); else location.hash = hash;
      });
    }
    panel.append(field('คะแนน (เต็ม ' + w.maxScore + ')', score), field('ข้อความถึงนักเรียน', msg),
      button('btn full', nextTodo ? 'ให้คะแนนและไปคนที่ยังไม่ตรวจ' : 'บันทึกคะแนน', function (b) { submit('', b); }),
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
    var k = cfg.criteria || {};
    var kSubmit = input(k.submitPct, 'decimal', 3), kScore = input(k.scorePct, 'decimal', 3);
    var kAll = check('ต้องส่งงานบังคับครบ (งานที่ใส่ในหน่วยแบบ "ต้องเรียนจึงจะจบหน่วย")', k.requireAll === true);
    var crit = el('div', 'formrow wide');
    crit.append(el('p', 'mut wide', 'เกณฑ์จบวิชา ครูกำหนดเองได้ทั้งหมด เปิดเฉพาะข้อที่ต้องการ ช่องว่างคือไม่กำหนด'),
      field('ส่งงานอย่างน้อย (%)', kSubmit), field('คะแนนรวมอย่างน้อย (%)', kScore), kAll.box);
    var save = el('button', 'btn', 'บันทึกการตั้งค่า'); save.type = 'submit';
    f.append(el('p', 'mut wide', 'หมวดคะแนน (ไม่ใส่ก็ได้ ระบบจะรวมคะแนนดิบทุกงาน) ถ้าใส่ น้ำหนักต้องรวม 100'), cats,
      button('btn line', 'เพิ่มหมวด', function () { addCat(); }), field('รูปแบบผลการเรียน', type), passField, scheme, show_.box, crit, save);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      send('saveGradeConfig', { config: {
        categories: rows.map(function (x) { return { id: x.id, name: x.name.value, weight: Number(x.weight.value) }; }),
        type: type.value, passMin: Number(passMin.value), mins: mins.map(function (i) { return Number(i.value); }), showGrade: show_.input.checked,
        criteria: { submitPct: kSubmit.value.trim() === '' ? null : Number(kSubmit.value), scorePct: kScore.value.trim() === '' ? null : Number(kScore.value), requireAll: kAll.input.checked }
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
    var hasCrit = finalMode && r.rows.some(function (x) { return x.criteria; });
    var locked = r.config.announcedAt > 0;
    ['นักเรียน'].concat(r.config.categories.map(function (c) { return c.name + ' (' + c.weight + ')'; }), ['รวม', 'ขาดงาน'], hasCrit ? ['เกณฑ์จบวิชา'] : [], ['ผล', 'กำหนดเอง'])
      .forEach(function (h) { head.append(el('th', '', h)); });
    t.append(head);
    r.rows.forEach(function (s) {
      var tr = el('tr'), who = el('td');
      who.append(el('b', '', s.name), el('p', 'mut', s.classRoom + ' เลขที่ ' + s.number));
      tr.append(who);
      s.cats.forEach(function (c) { tr.append(el('td', '', c === null ? '–' : String(c))); });
      tr.append(el('td', '', s.total === null ? '–' : String(s.total)), el('td', '', String(s.missing)));
      if (hasCrit) {
        var ct = el('td');
        if (s.criteria) {
          ct.append(khit.chip(s.criteria.pass ? ['ผ่านเกณฑ์', 'ok'] : ['ยังไม่ผ่าน', 'back']));
          s.criteria.checks.filter(function (x) { return !x.ok; }).forEach(function (x) { ct.append(el('p', 'mut', x.label + ' (ได้ ' + x.have + ')')); });
        }
        tr.append(ct);
      }
      var res = el('td'); res.append(el('b', '', s.result)); tr.append(res);
      var opts = r.config.type === 'passfail' ? ['', 'ร', 'มส', 'ผ', 'มผ'] : ['', 'ร', 'มส'];
      if (s.override && opts.indexOf(s.override) < 0) opts.push(s.override);
      var ov = select(opts.map(function (o) { return [o, o || 'ตามคะแนน']; }), s.override);
      ov.setAttribute('aria-label', 'กำหนดผลของ ' + s.name);
      ov.disabled = locked;
      ov.onchange = function () { send('setOverride', { enrollId: s.enrollId, override: ov.value }, ov, 'บันทึกแล้ว', drawGrades); };
      var td = el('td'); td.append(ov); tr.append(td);
      t.append(tr);
    });
    wrap.append(t); box.append(wrap);
    return box;
  }

  // ---------- ประกาศผล ล็อกคะแนน ส่งออก ----------
  function csvCell(v) {
    v = String(v === null || v === undefined ? '' : v);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    return '"' + v.replace(/"/g, '""') + '"';
  }
  function exportCsv(r) {
    var head = ['ห้อง', 'เลขที่', 'เลขประจำตัว', 'ชื่อ'].concat(r.config.categories.map(function (c) { return c.name; }), ['รวม', 'ขาดงาน', 'ผล']);
    var withCrit = r.rows.some(function (x) { return x.criteria; });
    if (withCrit) head.push('ผ่านเกณฑ์จบวิชา');
    var lines = [head].concat(r.rows.map(function (s) {
      var line = [s.classRoom, s.number, s.studentId, s.name].concat(s.cats.map(function (c) { return c === null ? '' : c; }), [s.total === null ? '' : s.total, s.missing, s.result]);
      if (withCrit) line.push(s.criteria ? (s.criteria.pass ? 'ผ่าน' : 'ไม่ผ่าน') : '');
      return line;
    }));
    var text = '\ufeff' + lines.map(function (l) { return l.map(csvCell).join(','); }).join('\r\n');
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.href = url; a.download = 'ผลการเรียน-' + (r.course.code || 'วิชา') + '.csv';
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function announceDate(ms) {
    var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return khit.thaiWhen(d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()));
  }

  function announceCard(r) {
    var box = el('section', 'card'), locked = r.config.announcedAt > 0;
    box.append(el('h2', '', 'ประกาศผลและส่งออก'));
    if (locked) box.append(el('p', 'ok', 'ประกาศผลแล้วเมื่อ ' + announceDate(r.config.announcedAt) + ' คะแนนถูกล็อก นักเรียนเห็นผลของตัวเอง'));
    else box.append(el('p', 'mut', 'เมื่อประกาศผล ระบบนับทุกงาน (งานที่ไม่มีคะแนนเป็น 0) นักเรียนเห็นผลตัดเกรดของตัวเอง และคะแนนจะถูกล็อก แก้ไม่ได้จนกว่าจะยกเลิกประกาศ'));
    var row = el('div', 'formrow');
    var hasCrit = r.config.criteria && (r.config.criteria.submitPct !== null || r.config.criteria.scorePct !== null || r.config.criteria.requireAll);
    if (!locked && hasCrit) {
      var failing = r.rows.filter(function (x) { return x.criteria && !x.criteria.pass && !x.override; }).length;
      var mark = button('btn line', 'ตั้ง ร ให้ผู้ที่ยังไม่ผ่านเกณฑ์ (' + failing + ' คน)', function (b) {
        if (!failing) return khit.toast('ไม่มีผู้ที่ต้องตั้ง ร', true);
        send('markIncomplete', {}, b, 'ตั้ง ร แล้ว', drawGrades);
      });
      row.append(mark);
    }
    row.append(locked
      ? button('btn line', 'ยกเลิกประกาศและปลดล็อก', function (b) { send('announceResult', { announce: false }, b, 'ยกเลิกประกาศแล้ว', drawGrades); })
      : button('btn', 'ประกาศผลและล็อกคะแนน', function (b) { send('announceResult', { announce: true }, b, 'ประกาศผลแล้ว', drawGrades); }),
      button('btn line', 'ส่งออก CSV', function () { exportCsv(r); }),
      button('btn line', 'พิมพ์ / บันทึก PDF', function () { window.print(); }));
    box.append(row);
    return box;
  }

  function drawGrades() {
    load('gradeBook', { final: finalMode }, function (r) {
      var open = !!$('content').querySelector('details[open]');
      var set = settings(r); set.open = open;
      var side = el('div', 'sidecol sticky');
      side.append(announceCard(r), set);
      var cols = el('div', 'cols grade-cols');
      cols.append(gradeTable(r), side);
      show([title('สมุดคะแนน'), cols]);
    });
  }

  khit.showWork = function (part) {
    if (courseId !== part[1]) finalMode = false;
    courseId = part[1];
    $('content').replaceChildren(el('div', 'sk'));
    target = part[0] === 'works' && part[2] ? { unitId: part[2] } : null;
    if (target) newKind = part[3] === 'quiz' ? 'quiz' : 'submit';
    if (part[0] === 'works') load('works', {}, drawWorks);
    else if (part[0] === 'work') drawWork(part[2], part[3]);
    else drawGrades();
  };
})();
