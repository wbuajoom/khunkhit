// ผู้ดูแล: รายงานฉบับสมบูรณ์สำหรับพิมพ์ (ปก สรุปภาพรวม กราฟ ตารางสรุป และรายละเอียดรายวิชาพร้อมรายชื่อนักเรียน)
(function () {
  var el = khit.el, NS = 'http://www.w3.org/2000/svg';
  var ORDER = ['4', '3.5', '3', '2.5', '2', '1.5', '1', '0', 'ผ', 'มผ', 'ร', 'มส', '–'];
  var pf = ''; // คำนำหน้าเลขหัวข้อเมื่อรวมรายละเอียดหลายวิชาในเล่มเดียว เช่น 4.1.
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

  function fact(label, value) { var f = el('div', 'rf'); f.append(el('span', '', label), el('b', '', String(value))); return f; }
  function school(settings) { return settings && settings.school ? settings.school : ''; }
  var KIND = { video: 'วิดีโอ', reading: 'บทอ่าน', link: 'ลิงก์', live: 'นัดหมาย', note: 'ข้อความ', work: 'ใบงาน/แบบทดสอบ' };
  function when(ms) { var d = new Date(ms); return d.getDate() + ' ' + khit.months[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }

  // ---------- ลงนาม: ครูผู้จัดทำ (เพิ่มได้) + ผู้บริหาร 2 ตำแหน่ง ----------
  function signBox(role, name, pos) {
    var b = el('div', 'rsb');
    b.append(el('p', 'rsr', role), el('p', 'rsl', ''), el('p', '', '(' + (name || '................................................') + ')'),
      el('p', 'rmut', pos), el('p', 'rmut', 'วันที่ ......../......../........'));
    return b;
  }
  function signs(no, state) {
    var s = el('section', 'rpage rsign');
    s.append(sec(no, 'ลงนามรับรอง'), el('p', 'rtext', 'ขอรับรองว่าข้อมูลในรายงานฉบับนี้ถูกต้องตามที่ปรากฏในระบบคุณคิด ณ วันที่ ' + today()));
    var t = el('div', 'rsg rsg-t');
    t.style.gridTemplateColumns = 'repeat(' + Math.min(3, Math.max(1, state.teachers.length)) + ',1fr)';
    state.teachers.forEach(function (n) { t.append(signBox('ผู้จัดทำรายงาน', n, 'ครูผู้สอน')); });
    if (!state.teachers.length) t.append(signBox('ผู้จัดทำรายงาน', '', 'ครูผู้สอน'));
    var x = el('div', 'rsg');
    x.style.gridTemplateColumns = 'repeat(3,1fr)'; x.style.gap = '44px 20px';
    x.append(signBox('ตรวจสอบ', state.exec.head, 'หัวหน้ากลุ่มสาระการเรียนรู้'), signBox('เห็นชอบ', state.exec.deputy, 'รองผู้อำนวยการกลุ่มบริหารวิชาการ'), signBox('อนุมัติ', state.exec.director, 'ผู้อำนวยการโรงเรียน'));
    s.append(t, x);
    return s;
  }
  // แผงเลือกผู้ลงนาม (ไม่พิมพ์) ; onChange วาดส่วนลงนามใหม่ ; save = บันทึกเป็นค่าตั้งต้นของวิชา (ไม่มีถ้าเป็นรายงานสรุป)
  function signPanel(state, names, onChange, save) {
    var p = el('div', 'rpanel noprint'), chips = el('div', 'rchips'), add = el('input'), list = el('datalist'), btn = el('button', 'btn line small', 'เพิ่ม');
    list.id = 'rsList'; add.setAttribute('list', 'rsList'); add.maxLength = 80; add.placeholder = 'เลือกครูในระบบ หรือพิมพ์ชื่อเอง';
    add.setAttribute('aria-label', 'ชื่อครูผู้ลงนาม'); btn.type = 'button';
    names.forEach(function (n) { list.append(new Option(n, n)); });
    function draw() {
      chips.replaceChildren();
      state.teachers.forEach(function (n, i) {
        var c = el('span', 'rsc'), x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'เอา ' + n + ' ออก');
        x.onclick = function () { state.teachers.splice(i, 1); draw(); onChange(); };
        c.append(document.createTextNode(n), x); chips.append(c);
      });
      if (!state.teachers.length) chips.append(el('span', 'rmut', 'ยังไม่มีครูผู้ลงนาม'));
    }
    function addName() {
      var v = add.value.replace(/\s+/g, ' ').trim();
      if (!v || state.teachers.indexOf(v) >= 0) return;
      if (state.teachers.length >= 10) return khit.toast('ผู้ลงนามได้ไม่เกิน 10 คน', true);
      state.teachers.push(v); add.value = ''; draw(); onChange();
    }
    btn.onclick = addName;
    add.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); addName(); } };
    var row = el('div', 'acts'); row.append(add, btn);
    if (save) {
      var keep = el('button', 'btn tonal small', 'บันทึกเป็นค่าตั้งต้นของวิชานี้'); keep.type = 'button';
      keep.onclick = function () {
        keep.disabled = true;
        khit.api('saveSigners', { courseId: save, signers: state.teachers }).then(function (r) { keep.disabled = false; khit.toast(r.ok ? 'บันทึกผู้ลงนามแล้ว' : r.error, !r.ok); });
      };
      row.append(keep);
    }
    var hl = el('label', 'field'), hi = el('input');
    hi.maxLength = 100; hi.value = state.exec.head || ''; hi.placeholder = 'คำนำหน้า ชื่อ นามสกุล';
    hi.oninput = function () { state.exec.head = hi.value.replace(/\s+/g, ' ').trim(); onChange(); };
    hl.append(document.createTextNode('หัวหน้ากลุ่มสาระการเรียนรู้ (แก้เฉพาะตอนพิมพ์ได้)'), hi);
    var exec = el('p', 'rmut', 'ผู้บริหาร: รองผู้อำนวยการกลุ่มบริหารวิชาการ ' + (state.exec.deputy || '(ยังไม่ตั้งชื่อ)') + ' · ผู้อำนวยการ ' + (state.exec.director || '(ยังไม่ตั้งชื่อ)') +
      (khit.isAdmin ? ' (แก้ได้ที่หน้ารายงาน > ตั้งค่ารายงาน)' : ' (ผู้ดูแลระบบเป็นผู้ตั้งชื่อ)'));
    p.append(el('b', '', 'ผู้ลงนาม (ครู)'), chips, row, list, hl, exec);
    draw();
    return p;
  }

  // ---------- โครงหน้าตัวอย่างก่อนพิมพ์ ----------
  function shell(host, title, restore, backTo) {
    var hold = document.createDocumentFragment();
    if (restore) while (host.firstChild) hold.append(host.firstChild);
    var oldTitle = document.title, doc = el('div', 'rpt'), bar = el('div', 'rbar noprint'), status = el('p', 'rmut', 'กำลังรวบรวมข้อมูล');
    var back = el('button', 'btn line small', 'กลับ'), go = el('button', 'btn line small', 'พิมพ์'), dl = el('button', 'btn small', 'ดาวน์โหลด PDF'), tools = el('div', 'acts');
    back.type = go.type = dl.type = 'button'; go.disabled = dl.disabled = true; go.prepend(khit.icon('printer')); dl.prepend(khit.icon('download'));
    tools.append(back, dl, go);
    bar.append(el('b', '', title), status, tools);
    var panel = el('div');
    host.replaceChildren(bar, panel, doc);
    document.body.classList.add('printing');
    var sh = { doc: doc, status: status, panel: panel, alive: true, go: go };
    function leave() {
      sh.alive = false;
      document.body.classList.remove('printing'); document.title = oldTitle;
      window.removeEventListener('hashchange', leave);
      if (restore) { host.replaceChildren(); host.append(hold); }
    }
    back.onclick = function () { if (backTo) location.hash = backTo; else leave(); };
    window.addEventListener('hashchange', leave);
    window.addEventListener('afterprint', function () { document.title = oldTitle; });
    sh.ready = function (docTitle, text) {
      status.textContent = text; go.disabled = dl.disabled = false;
      go.onclick = function () { document.title = docTitle; window.print(); };
      dl.onclick = function () {
        dl.disabled = go.disabled = true;
        khit.downloadPdf(doc, docTitle, function (t) { status.textContent = t; }).then(function () { status.textContent = text; khit.toast('บันทึกไฟล์ PDF แล้ว'); }, function (e) { status.textContent = text; khit.toast(e.message || 'สร้าง PDF ไม่สำเร็จ', true); })
          .then(function () { dl.disabled = go.disabled = false; });
      };
    };
    return sh;
  }
  function loadSettings() { return khit.api('reportSettings', {}); }

  // ================= รายงานสรุปรวม (ไม่มีชื่อนักเรียน) =================
  function sumCover(r, who, full) {
    var d = el('section', 'rcover'), logo = el('img'); logo.src = 'assets/logo-lockup.png'; logo.alt = 'คุณคิด';
    d.append(logo);
    if (school(r.settings)) d.append(el('p', 'rschool', r.settings.school));
    d.append(el('h1', 'rtitle', 'รายงานสรุปผลการจัดการเรียนรู้ออนไลน์'), el('p', 'rsubt', 'ภาคเรียนที่ ' + r.term + (r.scopeName ? ' · ' + r.scopeName : '')),
      el('p', 'rmut', 'จัดทำเมื่อ ' + today() + (who ? ' โดย ' + who : '')));
    var T = r.total, k = el('div', 'rkpis');
    k.append(kpi(T.courses, 'รายวิชา', ''), kpi(T.teachers, 'ครูผู้สอน', 'g'), kpi(T.students, 'นักเรียน (คน)', ''), kpi(pct(T.submitPct), 'อัตราส่งงานเฉลี่ย', 'g'),
      kpi(T.risk, 'ต้องติดตาม (คน-วิชา)', 'p'), kpi(T.waiting, 'งานรอตรวจ', 'y'), kpi(T.pending, 'รออนุมัติเข้าเรียน', 'y'), kpi(T.announced, 'วิชาที่ประกาศผลแล้ว', 'g'));
    d.append(k);
    var toc = el('ol', 'rtoc');
    ['สรุปภาพรวมและกราฟ', 'ตารางสรุปรายวิชา', 'ผลการเรียนรายวิชา'].concat(full ? ['รายละเอียดรายวิชา ' + r.rows.length + ' วิชา (ข้อมูลรายวิชา โครงสร้าง การวัดผล งาน สรุปผล รายชื่อนักเรียน การติดตาม ประกาศ)'] : [], ['ลงนามรับรอง']).forEach(function (t) { toc.append(el('li', '', t)); });
    d.append(el('p', 'rbt', 'สารบัญ'), toc, el('p', 'rmut rpriv', full ? 'เอกสารนี้มีข้อมูลส่วนบุคคลของนักเรียน ใช้ภายในโรงเรียนตามวัตถุประสงค์ทางการศึกษาเท่านั้น' : 'รายงานสรุปนี้แสดงเป็นตัวเลข ไม่มีชื่อนักเรียน'));
    return d;
  }
  function sumOverview(r) {
    var s = el('section', 'rpage');
    s.append(sec(1, 'สรุปภาพรวมและกราฟ'));
    var open = r.rows.filter(function (x) { return !x.closed && !x.announced; }).length, ann = r.rows.filter(function (x) { return x.announced; }).length;
    var closed = r.rows.filter(function (x) { return x.closed && !x.announced; }).length, grid = el('div', 'rgrid2');
    grid.append(box('สถานะรายวิชา', donut([{ label: 'เปิดอยู่', value: open, color: '#4338CA' }, { label: 'ปิดแล้ว', value: closed, color: '#9CA3AF' }, { label: 'ประกาศผลแล้ว', value: ann, color: '#0F766E' }])),
      box('การกระจายผลการเรียน (ทุกวิชา)', columns(distList(r.dist))));
    s.append(grid);
    s.append(box('อัตราการส่งงานรายวิชา', hbars(r.rows.map(function (x) { return { label: x.title, value: x.submitPct || 0, text: pct(x.submitPct) }; }), 100, '#0F766E')));
    s.append(box('คะแนนเฉลี่ยรายวิชา', hbars(r.rows.map(function (x) { return { label: x.title, value: x.avgTotal || 0, text: pct(x.avgTotal) }; }), 100, '#4338CA')));
    s.append(box('นักเรียนที่ต้องติดตามเทียบกับนักเรียนทั้งหมด', hbars(r.rows.map(function (x) {
      return { label: x.title, value: x.students ? Math.round(x.risk * 100 / x.students) : 0, text: x.risk + ' จาก ' + x.students + ' คน' };
    }), 100, '#BE185D')));
    if (r.admin && !r.scope) {
      var tt = {};
      r.rows.forEach(function (x) { var t = tt[x.teacher] || (tt[x.teacher] = { courses: 0, students: 0 }); t.courses++; t.students += x.students; });
      s.append(box('ภาระงานสอนของครู', hbars(Object.keys(tt).map(function (k) { return { label: k, value: tt[k].students, text: tt[k].courses + ' วิชา · ' + tt[k].students + ' คน' }; }),
        Object.keys(tt).reduce(function (m, k) { return Math.max(m, tt[k].students); }, 1), '#4338CA')));
    }
    s.append(el('p', 'rmut', 'อัตราส่งงาน = งานที่ส่งแล้ว ÷ (นักเรียน × งานที่เผยแพร่) ต้องติดตาม = มีงานค้างส่ง ช้ากว่าแผน หรือไม่ได้เข้าระบบเกิน 7 วัน'));
    return s;
  }
  function sumTable(r) {
    var s = el('section', 'rpage');
    s.append(sec(2, 'ตารางสรุปรายวิชา'));
    s.append(table(['ที่', 'รายวิชา', 'ครูผู้สอน', 'นักเรียน', 'งาน', 'ส่งงาน', 'คะแนนเฉลี่ย', 'ต้องติดตาม', 'รอตรวจ', 'สถานะ'],
      r.rows.map(function (x, i) { return [String(i + 1), x.title, x.teacher, x.students + (x.pending ? ' (+' + x.pending + ')' : ''), x.works, pct(x.submitPct), pct(x.avgTotal), x.risk, x.waiting, state(x)]; }),
      ['c', 'l', 'l', 'c', 'c', 'c', 'c', 'c', 'c', 'c']));
    s.append(el('p', 'rmut', 'นักเรียนในวงเล็บคือผู้ที่รอครูอนุมัติเข้าเรียน · คะแนนเฉลี่ยคิดจากคะแนนรวมร้อยละของนักเรียนที่มีคะแนน'));
    s.append(sec(3, 'ผลการเรียนรายวิชา'));
    s.append(table(['รายวิชา', 'จำนวน', 'คะแนนเฉลี่ย', 'ผ่านเกณฑ์', 'การกระจายผลการเรียน'],
      r.rows.map(function (x) {
        return [x.title, x.students, pct(x.avgTotal), pct(x.passPct), ORDER.filter(function (k) { return x.dist[k]; }).map(function (k) { return (k === '–' ? 'ยังไม่มีผล' : k) + ': ' + x.dist[k]; }).join('  ') || '–'];
      }), ['l', 'c', 'c', 'c', 'l']));
    return s;
  }

  // full = รวมรายละเอียดทุกวิชาของครูไว้ในเล่มเดียว (รายงานของครูรายบุคคล) ; ไม่ใช่ = สรุปตัวเลขอย่างเดียว (ผู้ดูแลดูทุกครู)
  khit.printReport = function (r, who, full) {
    var host = khit.$('reportAdmin'), sh = shell(host, full ? 'ตัวอย่างรายงานของครูก่อนพิมพ์' : 'ตัวอย่างรายงานสรุปก่อนพิมพ์', true, '');
    r.scopeName = r.scope ? (r.teachers.filter(function (t) { return t.email === r.scope; })[0] || {}).name : (r.admin ? 'คุณครูทุกคน' : '');
    var st = { teachers: (r.signers.length <= 4 ? r.signers.slice() : (who ? [who] : [])), exec: { head: r.settings.head, deputy: r.settings.deputy, director: r.settings.director } };
    var n = r.rows.length, signNo = full ? 4 + n : 4;
    sh.doc.append(sumCover(r, who, full), sumOverview(r), sumTable(r));
    var holder = el('div');
    function drawSign() { holder.replaceChildren(signs(signNo, st)); }
    drawSign(); sh.doc.append(holder);
    loadSettings().then(function (o) {
      if (!sh.alive) return;
      sh.panel.replaceChildren(signPanel(st, o.ok ? o.teachers.map(function (t) { return t.name; }) : [], drawSign, ''));
    });
    var title = 'รายงาน' + (full ? 'ครู' : 'สรุป') + '-' + r.term.replace('/', '-');
    if (!full || !n) return sh.ready(title, 'พร้อมพิมพ์ · ' + n + ' วิชา');
    var i = 0;
    function next() {
      if (!sh.alive) return;
      if (i >= n) return sh.ready(title, 'พร้อมพิมพ์ · ' + n + ' วิชา');
      sh.status.textContent = 'กำลังรวบรวมรายละเอียดรายวิชา ' + (i + 1) + '/' + n;
      khit.api('reportCourse', { courseId: r.rows[i].courseId }).then(function (d) {
        if (!sh.alive) return;
        if (!d.ok) { sh.status.textContent = d.error; return; }
        var part = el('div');
        pf = (4 + i) + '.';
        var band = el('section', 'rpage rdiv');
        band.append(el('div', 'rdn1', 'รายวิชาที่ ' + (i + 1) + ' จาก ' + n), el('div', 'rdn2', d.course.title), el('p', 'rmut', [d.course.code, 'ภาคเรียนที่ ' + d.course.term].filter(Boolean).join(' · ')));
        part.append(band, courseInfo(d), courseStructure(d), courseAssess(d), courseWorks(d), courseSummary(d), courseStudents(d), courseFollow(d));
        pf = '';
        sh.doc.insertBefore(part, holder);
        i++; next();
      });
    }
    next();
  };

  // ================= รายงานรายวิชาฉบับสมบูรณ์ =================
  function courseCover(d, who) {
    var c = d.course, e = el('section', 'rcover'), logo = el('img'); logo.src = 'assets/logo-lockup.png'; logo.alt = 'คุณคิด';
    e.append(logo);
    if (school(d.settings)) e.append(el('p', 'rschool', d.settings.school));
    e.append(el('h1', 'rtitle', 'รายงานผลการจัดการเรียนรู้รายวิชา'), el('p', 'rsubt', c.title),
      el('p', 'rmut', [c.code, 'ภาคเรียนที่ ' + c.term, c.rooms ? 'ห้อง ' + c.rooms : '', 'ครูผู้สอน ' + d.signers.join(', ')].filter(Boolean).join(' · ')),
      el('p', 'rmut', 'จัดทำเมื่อ ' + today() + (who ? ' โดย ' + who : '')));
    var k = el('div', 'rkpis'), n = d.students.length;
    var done = d.students.filter(function (x) { return x.total !== null; }).length;
    k.append(kpi(n, 'นักเรียน (คน)', ''), kpi(d.workCount, 'ใบงาน/แบบทดสอบ', 'g'), kpi(pct(d.avgTotal), 'คะแนนเฉลี่ย', 'g'), kpi(state(c), 'สถานะวิชา', ''),
      kpi(d.follow.overdue, 'ค้างส่งงาน (คน)', 'p'), kpi(d.follow.behind, 'ช้ากว่าแผน (คน)', 'y'), kpi(d.follow.away, 'หายเกิน 7 วัน (คน)', 'y'), kpi(done, 'มีคะแนนแล้ว (คน)', 'g'));
    e.append(k);
    var toc = el('ol', 'rtoc');
    ['ข้อมูลรายวิชา', 'โครงสร้างรายวิชา', 'การวัดและประเมินผล', 'ใบงานและแบบทดสอบ', 'สรุปผลการเรียน', 'รายชื่อนักเรียนและผลรายคน', 'การติดตามนักเรียน', 'ประกาศในวิชา', 'ลงนามรับรอง']
      .forEach(function (t) { toc.append(el('li', '', t)); });
    e.append(el('p', 'rbt', 'สารบัญ'), toc, el('p', 'rmut rpriv', 'เอกสารนี้มีข้อมูลส่วนบุคคลของนักเรียน ใช้ภายในโรงเรียนตามวัตถุประสงค์ทางการศึกษาเท่านั้น'));
    return e;
  }
  function textBlock(label, value) { return value ? [sub(label), el('p', 'rtext', value)] : []; }

  function courseInfo(d) {
    var s = el('section', 'rpage'), info = d.info, c = d.course;
    s.append(sec(pf + 1, 'ข้อมูลรายวิชา'));
    var head = el('div', 'rch');
    head.append(el('div', 'rct', c.title), el('div', 'rcs', [c.code, 'ครู' + d.signers.join(', '), 'ภาคเรียนที่ ' + c.term, c.rooms ? 'ห้อง ' + c.rooms : ''].filter(Boolean).join(' · ')));
    s.append(head);
    var facts = el('div', 'rfacts');
    var unitHours = d.units.reduce(function (n, u) { return n + u.hours; }, 0);
    function v(x) { return x === '' || x === undefined || x === null ? '–' : x; }
    [['รหัสวิชา', c.code], ['ชื่อวิชา', c.title], ['กลุ่มสาระการเรียนรู้', info.learningArea], ['ประเภทรายวิชา', info.courseType], ['ระดับชั้น', info.level],
      ['ภาคเรียน/ปีการศึกษา', c.term], ['หน่วยกิต', info.credits], ['ชั่วโมงทั้งรายวิชา', info.hours], ['ชั่วโมงรวมของหน่วย', unitHours || ''], ['ห้องที่เรียน', c.rooms],
      ['ครูผู้สอน', d.signers.join(', ')], ['นักเรียน', d.students.length + ' คน'], ['งานที่เผยแพร่', d.workCount + ' ชิ้น'], ['สถานะ', state(c)]]
      .forEach(function (p) { facts.append(fact(p[0], v(p[1]))); });
    s.append(facts);
    function block(label, value) { s.append(sub(label), el('p', 'rtext', value || '–')); }
    block('คำอธิบายรายวิชา', info.about);
    var outcomes = String(info.outcomes || '').split('\n').map(function (t) { return t.trim(); }).filter(Boolean);
    s.append(sub('ตัวชี้วัดหรือผลการเรียนรู้'));
    if (outcomes.length) { var ol = el('ol', 'rlist'); outcomes.forEach(function (t) { ol.append(el('li', '', t)); }); s.append(ol); } else s.append(el('p', 'rtext', '–'));
    block('รายละเอียดคะแนนและการวัดผล', info.assessment);
    block('สมรรถนะและคุณลักษณะอันพึงประสงค์', info.competencies);
    block('สื่อและอุปกรณ์ที่นักเรียนต้องเตรียม', info.materials);
    block('ช่องทางติดต่อครู และเวลาที่ครูตอบ', info.contact);
    return s;
  }
  function courseStructure(d) {
    var s = el('section', 'rpage');
    s.append(sec(pf + 2, 'โครงสร้างรายวิชา'));
    if (!d.units.length) s.append(el('p', 'rmut', 'ยังไม่มีหน่วยการเรียน'));
    var totalH = d.units.reduce(function (n, u) { return n + u.hours; }, 0);
    d.units.forEach(function (u, i) {
      s.append(sub('หน่วยที่ ' + (i + 1) + ' ' + u.title + (u.weeks || u.hours ? ' (' + [u.weeks ? u.weeks + ' สัปดาห์' : '', u.hours ? u.hours + ' ชั่วโมง' : ''].filter(Boolean).join(' · ') + ')' : '')));
      s.append(table(['ที่', 'รายการ', 'ชนิด', 'บังคับ', 'นัดหมาย'], u.items.map(function (it, k) {
        return [String(k + 1), it.title, KIND[it.kind] || it.kind, it.required ? 'ใช่' : '–', it.liveAt ? khit.thaiWhen(it.liveAt).replace(' เวลา', '') : '–'];
      }), ['c', 'l', 'c', 'c', 'c']));
    });
    if (d.units.length) s.append(el('p', 'rmut', 'รวม ' + d.units.length + ' หน่วย' + (totalH ? ' · ' + totalH + ' ชั่วโมง' : '')));
    return s;
  }
  function courseAssess(d) {
    var s = el('section', 'rpage'), cfg = d.config;
    s.append(sec(pf + 3, 'การวัดและประเมินผล'));
    if (cfg.categories.length) s.append(sub('สัดส่วนคะแนนตามหมวด'), hbars(cfg.categories.map(function (k) { return { label: k.name, value: k.weight, text: k.weight + '%' }; }), 100, '#4338CA'));
    else s.append(el('p', 'rmut', 'ไม่ได้แบ่งหมวดคะแนน ใช้คะแนนดิบรวมทุกงาน'));
    s.append(sub('เกณฑ์ผลการเรียน'));
    if (cfg.type === 'passfail') s.append(el('p', 'rtext', 'ผลการเรียน ผ / มผ ผ่านเมื่อได้คะแนนตั้งแต่ ' + cfg.passMin + '%'));
    else s.append(table(['ผลการเรียน', 'ช่วงคะแนน (ร้อยละ)'], cfg.scheme.map(function (x, i) {
      return [String(x.gp), i ? x.minScore + ' ถึงต่ำกว่า ' + cfg.scheme[i - 1].minScore : x.minScore + ' ขึ้นไป'];
    }), ['c', 'c']));
    var k = cfg.criteria || {}, lines = [];
    if (k.submitPct !== null && k.submitPct !== undefined) lines.push('ส่งงานอย่างน้อย ' + k.submitPct + '%');
    if (k.scorePct !== null && k.scorePct !== undefined) lines.push('คะแนนรวมอย่างน้อย ' + k.scorePct + '%');
    if (k.requireAll) lines.push('ส่งงานบังคับครบทุกชิ้น');
    s.append(sub('เกณฑ์จบวิชา'), el('p', 'rtext', lines.length ? lines.join(' · ') : 'ครูไม่ได้กำหนดเกณฑ์จบวิชาเพิ่มเติม'));
    return s;
  }
  function courseWorks(d) {
    var s = el('section', 'rpage'), n = d.students.length;
    s.append(sec(pf + 4, 'ใบงานและแบบทดสอบ'));
    s.append(table(['ชิ้นงาน', 'ประเภท', 'หมวด', 'เต็ม', 'กำหนดส่ง', 'ส่งแล้ว', 'ส่งช้า', 'ตรวจแล้ว', 'เฉลี่ย'],
      d.works.map(function (w) {
        return [w.title + (w.counted === false ? ' (ไม่นับคะแนน)' : ''), w.mode === 'quiz' ? 'แบบทดสอบ' : w.mode === 'manual' ? 'ครูกรอกคะแนน' : 'ใบงาน', w.category || '–', w.maxScore, w.dueAt ? khit.thaiWhen(w.dueAt).replace(' เวลา', '') : '–',
          w.submitted + '/' + n, w.late || '–', w.graded, w.avg === null ? '–' : w.avg];
      }), ['l', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'c']));
    s.append(box('การส่งงานรายชิ้น (จากนักเรียน ' + n + ' คน)', hbars(d.works.map(function (w) { return { label: w.title, value: w.submitted, text: w.submitted + '/' + n }; }), Math.max(1, n), '#0F766E')));
    s.append(box('คะแนนเฉลี่ยรายชิ้น (ร้อยละของคะแนนเต็ม)', hbars(d.works.map(function (w) { return { label: w.title, value: w.avg === null || !w.maxScore ? 0 : Math.round(w.avg * 100 / w.maxScore), text: w.avg === null ? '–' : w.avg + '/' + w.maxScore }; }), 100, '#4338CA')));
    return s;
  }
  function courseSummary(d) {
    var s = el('section', 'rpage'), n = d.students.length;
    s.append(sec(pf + 5, 'สรุปผลการเรียน'));
    var k = el('div', 'rkpis');
    var pass = d.students.filter(function (x) { return x.criteria === 'ผ่าน'; }).length, hasCrit = d.students.some(function (x) { return x.criteria; });
    var sentAll = d.workCount ? Math.round(d.students.reduce(function (a, x) { return a + x.sent; }, 0) * 100 / (n * d.workCount || 1)) : null;
    k.append(kpi(n, 'นักเรียน (คน)', ''), kpi(pct(sentAll), 'อัตราส่งงาน', 'g'), kpi(pct(d.avgTotal), 'คะแนนเฉลี่ย', 'g'), kpi(hasCrit ? pass + '/' + n : '–', 'ผ่านเกณฑ์จบวิชา', 'y'));
    s.append(k);
    var two = el('div', 'rgrid2');
    two.append(box('การกระจายผลการเรียน', columns(distList(d.dist))),
      box('การกระจายคะแนนรวม (ร้อยละ)', columns(range(10).map(function (i) { return { label: i === 9 ? '90+' : i * 10 + '', value: d.hist[i], color: i < 5 ? '#BE185D' : '#4338CA' }; }))));
    s.append(two);
    return s;
  }
  function courseStudents(d) {
    var s = el('section', 'rpage'), cats = d.config.categories;
    s.append(sec(pf + 6, 'รายชื่อนักเรียนและผลรายคน'));
    var rooms = [];
    d.students.forEach(function (x) { if (rooms.indexOf(x.classRoom) < 0) rooms.push(x.classRoom); });
    rooms.forEach(function (room) {
      var list = d.students.filter(function (x) { return x.classRoom === room; });
      s.append(sub('ห้อง ' + room + ' (' + list.length + ' คน)'));
      s.append(table(['เลขที่', 'เลขประจำตัว', 'ชื่อ-สกุล', 'ส่งงาน'].concat(cats.map(function (k) { return k.name; }), ['รวม', 'ผล', 'เกณฑ์']),
        list.map(function (x) {
          return [x.number, x.studentId, x.name, x.sent + '/' + d.workCount].concat(x.cats.map(function (v) { return v === null ? '–' : v; }),
            [x.total === null ? '–' : x.total + '%', el('b', '', x.result), x.criteria || '–']);
        }), ['c', 'c', 'l', 'c'].concat(cats.map(function () { return 'c'; }), ['c', 'c', 'c'])));
    });
    if (!d.students.length) s.append(el('p', 'rmut', 'ยังไม่มีนักเรียนในวิชา'));
    return s;
  }
  function courseFollow(d) {
    var s = el('section', 'rpage');
    s.append(sec(pf + 7, 'การติดตามนักเรียน'));
    var k = el('div', 'rkpis');
    k.append(kpi(d.follow.overdue, 'ค้างส่งงาน (คน)', 'p'), kpi(d.follow.behind, 'ช้ากว่าแผน (คน)', 'y'), kpi(d.follow.away, 'หายเกิน 7 วัน (คน)', 'y'), kpi(d.paused, 'พักแผน (คน)', ''));
    s.append(k);
    s.append(el('p', 'rtext', 'คำขอเลื่อนกำหนดส่ง ' + d.extensions.total + ' ครั้ง (อนุมัติ ' + d.extensions.approved + ' · ไม่อนุมัติ ' + d.extensions.rejected + ' · รอพิจารณา ' + d.extensions.pending + ')'));
    var risk = d.students.filter(function (x) { return x.overdue || x.behind || x.daysAway >= 7 || x.daysAway < 0; });
    s.append(sub('รายชื่อนักเรียนที่ต้องติดตาม (' + risk.length + ' คน)'), table(['ชื่อ-สกุล', 'ชั้น/เลขที่', 'ค้างส่ง', 'ช้ากว่าแผน', 'เข้าระบบล่าสุด'],
      risk.map(function (x) { return [x.name, x.classRoom + '/' + x.number, x.overdue || '–', x.behind ? x.behind + ' หน่วย' : '–', x.daysAway < 0 ? 'ยังไม่เคย' : x.daysAway === 0 ? 'วันนี้' : x.daysAway + ' วันก่อน']; }),
      ['l', 'c', 'c', 'c', 'c']));
    s.append(sec(pf + 8, 'ประกาศในวิชา'));
    if (!d.news.length) s.append(el('p', 'rmut', 'ไม่มีประกาศ'));
    else s.append(table(['วันที่', 'หัวข้อ', 'ผู้ประกาศ'], d.news.map(function (a) { return [when(a.createdAt), a.title, a.author]; }), ['c', 'l', 'l']));
    return s;
  }

  khit.printCourse = function (courseId, who) {
    var host = khit.$('content'), sh = shell(host, 'ตัวอย่างรายงานรายวิชาก่อนพิมพ์', false, '#progress/' + courseId);
    Promise.all([khit.api('reportCourse', { courseId: courseId }), loadSettings()]).then(function (res) {
      var d = res[0], o = res[1];
      if (!sh.alive) return;
      if (!d.ok) return (sh.status.textContent = d.error);
      var st = { teachers: d.signers.slice(), exec: { head: d.settings.head, deputy: d.settings.deputy, director: d.settings.director } };
      sh.doc.append(courseCover(d, who), courseInfo(d), courseStructure(d), courseAssess(d), courseWorks(d), courseSummary(d), courseStudents(d), courseFollow(d));
      var holder = el('div');
      function drawSign() { holder.replaceChildren(signs(9, st)); }
      drawSign(); sh.doc.append(holder);
      sh.panel.replaceChildren(signPanel(st, o.ok ? o.teachers.map(function (t) { return t.name; }) : [], drawSign, courseId));
      sh.ready('รายงาน-' + (d.course.code || 'วิชา') + '-' + d.course.term.replace('/', '-'), 'พร้อมพิมพ์ · ' + d.course.title);
    });
  };
})();
