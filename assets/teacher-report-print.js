// ผู้ดูแล: รายงานฉบับสมบูรณ์สำหรับพิมพ์ (ปก สรุปภาพรวม กราฟ ตารางสรุป และรายละเอียดรายวิชาพร้อมรายชื่อนักเรียน)
(function () {
  var el = khit.el, NS = 'http://www.w3.org/2000/svg';
  var ORDER = ['4', '3.5', '3', '2.5', '2', '1.5', '1', '0', 'ผ', 'มผ', 'ร', 'มส', '–'];
  var COLORS = ['#4338CA', '#0F766E', '#BE185D', '#F6C23E', '#6D28D9', '#0369A1'];

  function today() { var d = new Date(); return d.getDate() + ' ' + khit.months[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  function pct(v) { return v === null || v === undefined ? '–' : v + '%'; }
  function sec(no, text) {
    var d = el('div', 'rsec'); d.setAttribute('role', 'heading'); d.setAttribute('aria-level', '2');
    d.append(el('span', 'rno', String(no)), document.createTextNode(text));
    return d;
  }
  function sub(text) { var d = el('div', 'rsub', text); d.setAttribute('role', 'heading'); d.setAttribute('aria-level', '3'); return d; }
  function kpi(n, label, color) { var b = el('div', 'rkpi ' + (color || '')); b.append(el('b', '', String(n)), el('span', '', label)); return b; }
  function box(title, node) { var b = el('div', 'rbox'); b.append(el('div', 'rbt', title), node); return b; }

  // แท่งนอน: [{label, value (0-100 หรือสัดส่วนของ max), text}]
  function hbars(list, max, color) {
    var g = el('div', 'rhb');
    if (!list.length) g.append(el('p', 'rmut', 'ไม่มีข้อมูล'));
    list.forEach(function (x) {
      var track = el('div', 'rtrack'), fill = el('div', 'rfill');
      fill.style.width = Math.max(0, Math.min(100, max ? x.value * 100 / max : 0)) + '%';
      if (color) fill.style.background = color;
      track.append(fill);
      g.append(el('span', 'rlab', x.label), track, el('span', 'rval', x.text === undefined ? String(x.value) : x.text));
    });
    return g;
  }
  // แท่งตั้ง: [{label, value}]
  function columns(list) {
    var max = list.reduce(function (m, x) { return Math.max(m, x.value); }, 0) || 1, g = el('div', 'rcol');
    if (!list.some(function (x) { return x.value; })) return el('p', 'rmut', 'ยังไม่มีผลการเรียน');
    list.forEach(function (x, i) {
      var c = el('div', 'rcc'), bar = el('div', 'rcb');
      bar.style.height = Math.round(x.value * 100 / max) + '%';
      bar.style.background = x.color || COLORS[i % COLORS.length];
      var wrap = el('div', 'rcw'); wrap.append(bar);
      c.append(el('span', 'rcv', String(x.value)), wrap, el('span', 'rcl', x.label));
      g.append(c);
    });
    return g;
  }
  function donut(parts) {
    var total = parts.reduce(function (n, p) { return n + p.value; }, 0), wrap = el('div', 'rdn');
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 42 42'); svg.setAttribute('class', 'rsvg');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', parts.map(function (p) { return p.label + ' ' + p.value; }).join(' '));
    function circle(color, dash, offset) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', '21'); c.setAttribute('cy', '21'); c.setAttribute('r', '15.9155'); c.setAttribute('fill', 'none');
      c.setAttribute('stroke', color); c.setAttribute('stroke-width', '7');
      if (dash !== null) { c.setAttribute('stroke-dasharray', dash + ' ' + (100 - dash)); c.setAttribute('stroke-dashoffset', String(25 - offset)); }
      svg.append(c);
    }
    circle('#E5E7F2', null, 0);
    var acc = 0;
    if (total) parts.forEach(function (p) { if (!p.value) return; var d = p.value * 100 / total; circle(p.color, d, acc); acc += d; });
    var mid = document.createElementNS(NS, 'text'); mid.setAttribute('x', '21'); mid.setAttribute('y', '23'); mid.setAttribute('text-anchor', 'middle');
    mid.setAttribute('class', 'rsvgt'); mid.textContent = String(total); svg.append(mid);
    var legend = el('div', 'rleg');
    parts.forEach(function (p) {
      var row = el('p'), dot = el('i'); dot.style.background = p.color;
      row.append(dot, document.createTextNode(p.label + ' ' + p.value));
      legend.append(row);
    });
    wrap.append(svg, legend);
    return wrap;
  }
  // ตาราง: head = [[ข้อความ, คลาสจัดชิด]] ; rows = [[ข้อความหรือโหนด]]
  function table(head, rows, aligns) {
    var t = el('table', 'rtable'), th = el('thead'), hr = el('tr'), tb = el('tbody');
    head.forEach(function (h, i) { hr.append(el('th', aligns[i] || '', h)); });
    th.append(hr); t.append(th, tb);
    rows.forEach(function (r) {
      var tr = el('tr');
      r.forEach(function (c, i) { var td = el('td', aligns[i] || ''); if (c && c.nodeType) td.append(c); else td.textContent = c === null || c === undefined ? '' : String(c); tr.append(td); });
      tb.append(tr);
    });
    if (!rows.length) { var e = el('tr'), td = el('td', 'c', 'ไม่มีข้อมูล'); td.colSpan = head.length; e.append(td); tb.append(e); }
    return t;
  }
  function chip(text, cls) { return el('span', 'rchip ' + (cls || ''), text); }
  function distList(dist) {
    return ORDER.filter(function (k) { return dist[k]; }).map(function (k, i) {
      var color = k === 'ร' || k === 'มส' || k === 'มผ' || k === '0' ? '#BE185D' : k === 'ผ' || k === '4' || k === '3.5' ? '#0F766E' : '#4338CA';
      return { label: k === '–' ? 'ยังไม่มีผล' : k, value: dist[k], color: color };
    });
  }
  function sumDist(list) {
    var d = {};
    list.forEach(function (x) { Object.keys(x.dist).forEach(function (k) { d[k] = (d[k] || 0) + x.dist[k]; }); });
    return d;
  }
  function state(c) { return c.announced ? 'ประกาศผลแล้ว' : c.closed ? 'ปิดแล้ว' : 'เปิดอยู่'; }

  // ---------- ปกและสรุปภาพรวม ----------
  function cover(r, admin) {
    var d = el('section', 'rcover'), logo = el('img'); logo.src = 'assets/logo-lockup.png'; logo.alt = 'คุณคิด';
    d.append(logo, el('h1', 'rtitle', 'รายงานผลการจัดการเรียนรู้ออนไลน์'),
      el('p', 'rsubt', 'ระบบคุณคิด · ภาคเรียนที่ ' + r.term), el('p', 'rmut', 'จัดทำเมื่อ ' + today() + (admin ? ' โดย ' + admin : '')));
    var T = r.total, k = el('div', 'rkpis');
    k.append(kpi(T.courses, 'รายวิชา', ''), kpi(T.teachers, 'ครูผู้สอน', 'g'), kpi(T.students, 'นักเรียน (คน)', ''), kpi(pct(T.submitPct), 'อัตราส่งงานเฉลี่ย', 'g'),
      kpi(T.risk, 'ต้องติดตาม (คน-วิชา)', 'p'), kpi(T.waiting, 'งานรอตรวจ', 'y'), kpi(T.pending, 'รออนุมัติเข้าเรียน', 'y'), kpi(T.announced, 'วิชาที่ประกาศผลแล้ว', 'g'));
    d.append(k);
    var contents = el('ol', 'rtoc');
    ['สรุปภาพรวมและกราฟ', 'ตารางสรุปรายวิชา', 'รายละเอียดรายวิชา (' + r.rows.length + ' วิชา)', 'ลงนามรับรอง'].forEach(function (t) { contents.append(el('li', '', t)); });
    d.append(el('p', 'rbt', 'สารบัญ'), contents);
    d.append(el('p', 'rmut rpriv', 'เอกสารนี้มีข้อมูลส่วนบุคคลของนักเรียน ใช้ภายในโรงเรียนตามวัตถุประสงค์ทางการศึกษาเท่านั้น'));
    return d;
  }

  function overview(r, det) {
    var s = el('section', 'rpage');
    s.append(sec(1, 'สรุปภาพรวมและกราฟ'));
    var open = r.rows.filter(function (x) { return !x.closed && !x.announced; }).length, ann = r.rows.filter(function (x) { return x.announced; }).length;
    var closed = r.rows.filter(function (x) { return x.closed && !x.announced; }).length;
    var grid = el('div', 'rgrid2');
    grid.append(
      box('สถานะรายวิชา', donut([{ label: 'เปิดอยู่', value: open, color: '#4338CA' }, { label: 'ปิดแล้ว', value: closed, color: '#9CA3AF' }, { label: 'ประกาศผลแล้ว', value: ann, color: '#0F766E' }])),
      box('การกระจายผลการเรียน (ทุกวิชา)', columns(distList(sumDist(det)))));
    s.append(grid);
    s.append(box('อัตราการส่งงานรายวิชา', hbars(r.rows.map(function (x) { return { label: x.title, value: x.submitPct || 0, text: pct(x.submitPct) }; }), 100, '#0F766E')));
    s.append(box('จำนวนนักเรียนที่ต้องติดตามเทียบกับนักเรียนทั้งหมด', hbars(r.rows.map(function (x) {
      return { label: x.title, value: x.students ? Math.round(x.risk * 100 / x.students) : 0, text: x.risk + ' จาก ' + x.students + ' คน' };
    }), 100, '#BE185D')));
    var teachers = {};
    r.rows.forEach(function (x) { var t = teachers[x.teacher] || (teachers[x.teacher] = { courses: 0, students: 0 }); t.courses++; t.students += x.students; });
    s.append(box('ภาระงานสอนของครู (จำนวนนักเรียนในวิชาที่รับผิดชอบ)', hbars(Object.keys(teachers).map(function (k) {
      return { label: k, value: teachers[k].students, text: teachers[k].courses + ' วิชา · ' + teachers[k].students + ' คน' };
    }), Object.keys(teachers).reduce(function (m, k) { return Math.max(m, teachers[k].students); }, 1), '#4338CA')));
    s.append(el('p', 'rmut', 'อัตราส่งงาน = งานที่ส่งแล้ว ÷ (นักเรียน × งานที่เผยแพร่) ต้องติดตาม = มีงานค้างส่ง ช้ากว่าแผน หรือไม่ได้เข้าระบบเกิน 7 วัน'));
    return s;
  }

  function summaryTable(r, det) {
    var s = el('section', 'rpage');
    s.append(sec(2, 'ตารางสรุปรายวิชา'));
    var rows = r.rows.map(function (x, i) {
      var d = det[i];
      return [String(i + 1), x.title, x.teacher, x.students + (x.pending ? ' (+' + x.pending + ')' : ''), x.works, pct(x.submitPct), d ? pct(d.avgTotal) : '–', x.risk, x.waiting, state(x)];
    });
    s.append(table(['ที่', 'รายวิชา', 'ครูผู้สอน', 'นักเรียน', 'งาน', 'ส่งงาน', 'คะแนนเฉลี่ย', 'ต้องติดตาม', 'รอตรวจ', 'สถานะ'], rows, ['c', 'l', 'l', 'c', 'c', 'c', 'c', 'c', 'c', 'c']));
    s.append(el('p', 'rmut', 'นักเรียนในวงเล็บคือผู้ที่รอครูอนุมัติเข้าเรียน · คะแนนเฉลี่ยคิดจากคะแนนรวมร้อยละของนักเรียนที่มีคะแนน'));
    return s;
  }

  // ---------- รายละเอียดรายวิชา ----------
  function fact(label, value) { var f = el('div', 'rf'); f.append(el('span', '', label), el('b', '', String(value))); return f; }

  function courseSection(no, x, d) {
    var s = el('section', 'rpage rcourse'), c = d.course, info = d.info;
    var head = el('div', 'rch');
    head.append(el('div', 'rct', c.title), el('div', 'rcs', [c.code, 'ครู' + c.teacher, 'ภาคเรียนที่ ' + c.term, c.rooms ? 'ห้อง ' + c.rooms : ''].filter(Boolean).join(' · ')));
    s.append(sec('3.' + no, 'รายวิชา'), head);
    var facts = el('div', 'rfacts');
    [['กลุ่มสาระฯ', info.learningArea], ['ประเภทรายวิชา', info.courseType], ['ระดับชั้น', info.level], ['หน่วยกิต', info.credits], ['ชั่วโมงทั้งรายวิชา', info.hours]]
      .forEach(function (p) { if (p[1] !== '' && p[1] !== undefined) facts.append(fact(p[0], p[1])); });
    facts.append(fact('นักเรียน', d.students.length + ' คน'), fact('งานที่เผยแพร่', d.workCount + ' ชิ้น'), fact('สถานะ', state(c)), fact('คะแนนเฉลี่ย', pct(d.avgTotal)));
    s.append(facts);
    if (info.about) s.append(sub('คำอธิบายรายวิชา'), el('p', 'rtext', info.about));
    var outcomes = String(info.outcomes || '').split('\n').map(function (t) { return t.trim(); }).filter(Boolean);
    if (outcomes.length) { var ol = el('ol', 'rlist'); outcomes.forEach(function (t) { ol.append(el('li', '', t)); }); s.append(sub('ตัวชี้วัดหรือผลการเรียนรู้'), ol); }
    if (info.assessment || d.config.categories.length) {
      s.append(sub('การวัดและประเมินผล'));
      if (info.assessment) s.append(el('p', 'rtext', info.assessment));
      if (d.config.categories.length) s.append(hbars(d.config.categories.map(function (k) { return { label: k.name, value: k.weight, text: k.weight + '%' }; }), 100, '#4338CA'));
      s.append(el('p', 'rmut', d.config.type === 'passfail' ? 'ผลการเรียน ผ / มผ (ผ่านตั้งแต่ ' + d.config.passMin + '%)' : 'ผลการเรียนเป็นเกรด 4 ถึง 0'));
    }
    ['competencies', 'materials'].forEach(function (k) {
      if (info[k]) s.append(sub(k === 'competencies' ? 'สมรรถนะและคุณลักษณะอันพึงประสงค์' : 'สื่อและอุปกรณ์ที่ต้องเตรียม'), el('p', 'rtext', info[k]));
    });
    if (d.units.length) {
      s.append(sub('โครงสร้างรายวิชา'), table(['หน่วย', 'ชื่อหน่วย', 'สัปดาห์', 'ชั่วโมง', 'รายการ', 'ใบงาน/แบบทดสอบ'],
        d.units.map(function (u, i) { return [String(i + 1), u.title, u.weeks || '–', u.hours || '–', u.items, u.works]; }), ['c', 'l', 'c', 'c', 'c', 'c']));
    }
    if (d.works.length) {
      s.append(sub('ใบงานและแบบทดสอบ'), table(['ชิ้นงาน', 'ประเภท', 'หมวด', 'เต็ม', 'กำหนดส่ง', 'ส่งแล้ว', 'ตรวจแล้ว', 'เฉลี่ย'],
        d.works.map(function (w) {
          return [w.title, w.mode === 'quiz' ? 'แบบทดสอบ' : w.mode === 'manual' ? 'ครูกรอกคะแนน' : 'ใบงาน', w.category || '–', w.maxScore, w.dueAt ? khit.thaiWhen(w.dueAt).replace(' เวลา', '') : '–',
            w.submitted + '/' + d.students.length, w.graded, w.avg === null ? '–' : w.avg];
        }), ['l', 'c', 'c', 'c', 'c', 'c', 'c', 'c']));
    }
    var two = el('div', 'rgrid2');
    two.append(box('การกระจายผลการเรียน', columns(distList(d.dist))),
      box('การส่งงานรายชิ้น (จากนักเรียน ' + d.students.length + ' คน)', hbars(d.works.map(function (w) { return { label: w.title, value: w.submitted, text: w.submitted + '' }; }), Math.max(1, d.students.length), '#0F766E')));
    s.append(two);
    s.append(sub('รายชื่อนักเรียนและผลการเรียน'), table(['ที่', 'เลขประจำตัว', 'ชื่อ-สกุล', 'ชั้น/เลขที่', 'ส่งงาน', 'ค้าง', 'คะแนนรวม', 'ผล', 'เกณฑ์จบวิชา'],
      d.students.map(function (st, i) {
        return [String(i + 1), st.studentId, st.name, st.classRoom + '/' + st.number, st.sent + '/' + d.workCount, st.overdue || '–', st.total === null ? '–' : st.total + '%', el('b', '', st.result), st.criteria || '–'];
      }), ['c', 'c', 'l', 'c', 'c', 'c', 'c', 'c', 'c']));
    return s;
  }

  function signs() {
    var s = el('section', 'rpage rsign');
    s.append(sec(4, 'ลงนามรับรอง'), el('p', 'rtext', 'ขอรับรองว่าข้อมูลในรายงานฉบับนี้ถูกต้องตามที่ปรากฏในระบบคุณคิด ณ วันที่ ' + today()));
    var g = el('div', 'rsg');
    ['ผู้จัดทำรายงาน', 'หัวหน้ากลุ่มสาระการเรียนรู้', 'รองผู้อำนวยการฝ่ายวิชาการ', 'ผู้อำนวยการโรงเรียน'].forEach(function (t) {
      var b = el('div', 'rsb');
      b.append(el('p', '', '(................................................)'), el('p', 'rmut', t), el('p', 'rmut', 'วันที่ ......../......../........'));
      g.append(b);
    });
    s.append(g);
    return s;
  }

  // ---------- เปิดหน้าตัวอย่างและพิมพ์ ----------
  khit.printReport = function (r, adminName) {
    var host = khit.$('reportAdmin'), hold = document.createDocumentFragment();
    while (host.firstChild) hold.append(host.firstChild);
    var oldTitle = document.title, doc = el('div', 'rpt'), bar = el('div', 'rbar noprint'), status = el('p', 'rmut', 'กำลังรวบรวมข้อมูล 0/' + r.rows.length);
    var back = el('button', 'btn line small', 'กลับ'), go = el('button', 'btn small', 'พิมพ์ / บันทึก PDF');
    back.type = go.type = 'button'; go.disabled = true;
    go.prepend(khit.icon('printer'));
    var tools = el('div', 'acts'); tools.append(back, go);
    bar.append(el('b', '', 'ตัวอย่างรายงานก่อนพิมพ์'), status, tools);
    host.append(bar, doc);
    document.body.classList.add('printing');
    var alive = true;
    function leave() {
      alive = false;
      document.body.classList.remove('printing'); document.title = oldTitle;
      host.replaceChildren(); host.append(hold);
      window.removeEventListener('hashchange', leave);
    }
    back.onclick = leave;
    window.addEventListener('hashchange', leave);
    window.addEventListener('afterprint', function () { document.title = oldTitle; });
    var det = [], i = 0;
    function next() {
      if (!alive) return;
      if (i >= r.rows.length) return finish();
      khit.api('reportCourse', { courseId: r.rows[i].courseId }).then(function (d) {
        if (!alive) return;
        if (!d.ok) { status.textContent = d.error; return; }
        det.push(d); i++;
        status.textContent = 'กำลังรวบรวมข้อมูล ' + i + '/' + r.rows.length;
        next();
      });
    }
    function finish() {
      status.textContent = 'พร้อมพิมพ์ · ' + r.rows.length + ' วิชา';
      doc.append(cover(r, adminName), overview(r, det), summaryTable(r, det));
      det.forEach(function (d, k) { doc.append(courseSection(k + 1, r.rows[k], d)); });
      doc.append(signs());
      go.disabled = false;
      go.onclick = function () { document.title = 'รายงาน-' + r.term.replace('/', '-'); window.print(); };
    }
    next();
  };
})();
