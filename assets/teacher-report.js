// ผู้ดูแล: รายงานภาพรวมต่อภาคเรียน (นับเป็นจำนวน ไม่แสดงชื่อนักเรียน)
(function () {
  var $ = khit.$, el = khit.el;

  function stat(n, label, color) { var b = el('div', 'card stat ' + (color || '')); b.append(el('b', '', String(n)), el('p', 'mut', label)); return b; }

  function csv(r) {
    var head = ['วิชา', 'ครู', 'สถานะ', 'นักเรียน', 'รออนุมัติ', 'งาน', 'รอตรวจ', 'ส่งงาน %', 'ค้างส่ง', 'ช้ากว่าแผน', 'หายเกิน 7 วัน', 'ต้องติดตาม', 'ประกาศผล'];
    var lines = [head].concat(r.rows.map(function (x) {
      return [x.title, x.teacher, x.closed ? 'ปิดแล้ว' : 'เปิดอยู่', x.students, x.pending, x.works, x.waiting, x.submitPct === null ? '' : x.submitPct, x.overdue, x.behind, x.away, x.risk, x.announced ? 'ประกาศแล้ว' : 'ยังไม่ประกาศ'];
    }));
    var text = lines.map(function (l) { return l.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = el('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
    a.download = 'รายงาน-' + r.term.replace('/', '-') + '.csv';
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }

    // ตั้งค่ารายงาน (ผู้ดูแล): ชื่อโรงเรียนบนปก หัวหน้ากลุ่มสาระฯ และผู้บริหาร 2 ตำแหน่งที่ลงนาม
  function settingsCard(st) {
    var f = el('form', 'card formrow'), inputs = {};
    f.append(el('h2', 'wide', 'ตั้งค่ารายงาน'));
    [['school', 'ชื่อโรงเรียน (แสดงบนปกรายงาน)', 'เช่น โรงเรียนบ้านพลา'], ['head', 'หัวหน้ากลุ่มสาระการเรียนรู้ (ค่าตั้งต้น)', 'คำนำหน้า ชื่อ นามสกุล'], ['deputy', 'รองผู้อำนวยการกลุ่มบริหารวิชาการ', 'คำนำหน้า ชื่อ นามสกุล'], ['director', 'ผู้อำนวยการโรงเรียน', 'คำนำหน้า ชื่อ นามสกุล']].forEach(function (x) {
      var l = el('label', 'field wide'), i = el('input'); i.maxLength = 120; i.value = st[x[0]] || ''; i.placeholder = x[2]; inputs[x[0]] = i;
      l.append(document.createTextNode(x[1]), i); f.append(l);
    });
    f.append(el('p', 'mut wide', 'ผู้ลงนามที่เป็นครู ครูแต่ละท่านเลือกเองได้ตอนพิมพ์รายงาน'));
    var save = el('button', 'btn', 'บันทึกการตั้งค่า'); save.type = 'submit';
    save.prepend(khit.icon('save')); f.append(save);
    f.onsubmit = function (ev) {
      ev.preventDefault(); save.disabled = true;
      var body = {};
      Object.keys(inputs).forEach(function (k) { body[k] = inputs[k].value; });
      khit.api('saveReportSettings', { settings: body }).then(function (r) { save.disabled = false; khit.toast(r.ok ? 'บันทึกแล้ว' : r.error, !r.ok); });
    };
    return f;
  }

  khit.showReport = function (term, teacher) {
    var box = $('reportAdmin');
    box.replaceChildren(el('div', 'sk'), el('div', 'sk'));
    Promise.all([khit.api('report', { term: term || '', teacher: teacher || '' }), khit.api('terms')]).then(function (res) {
      var r = res[0], t = res[1];
      if (location.hash.indexOf('#report') !== 0) return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      var head = el('div', 'head'), pick = el('select'), tools = el('div', 'acts'), pickBox = el('label', 'pick');
      pickBox.append(khit.icon('calendar-days'), el('span', '', 'ภาคเรียน'), pick);
      var terms = t.ok ? t.terms : [];
      if (!terms.some(function (x) { return x.key === r.term; })) pick.append(new Option('ภาคเรียนที่ ' + r.term, r.term));
      terms.forEach(function (x) { pick.append(new Option('ภาคเรียนที่ ' + x.key, x.key)); });
      pick.value = r.term;
      var go = function (t, who) { location.hash = '#report/' + t.replace('/', '-') + (who ? '/' + who : ''); };
      var who = null;
      pick.onchange = function () { go(pick.value, who ? who.value : ''); };
      if (r.admin && r.teachers.length) {
        who = el('select'); who.setAttribute('aria-label', 'ครู');
        who.append(new Option('คุณครูทุกคน', ''));
        r.teachers.forEach(function (x) { who.append(new Option(x.name, x.email)); });
        who.value = r.scope || '';
        who.onchange = function () { go(pick.value, who.value); };
      }
      var print = el('button', 'btn line small', r.admin && !r.scope ? 'พิมพ์รายงานสรุป' : 'พิมพ์รายงานของครู'), exp = el('button', 'btn line small', 'ส่งออก CSV');
      print.type = exp.type = 'button';
      exp.prepend(khit.icon('table-2')); print.prepend(khit.icon('printer'));
      print.onclick = function () { khit.printReport(r, khit.meName, !(r.admin && !r.scope)); };
      exp.onclick = function () { csv(r); };
      var whoBox = null;
      if (who) { whoBox = el('label', 'pick'); whoBox.append(khit.icon('users'), el('span', '', 'ครู'), who); }
      if (whoBox) tools.append(whoBox);
      tools.append(pickBox, exp, print);
      head.append(el('h1', '', 'รายงานภาพรวม ภาคเรียนที่ ' + r.term), tools);
      
      var T = r.total, stats = el('div', 'stats');
      stats.append(stat(T.courses, 'วิชา (เปิด ' + T.open + ')', ''), stat(T.teachers, 'ครูผู้สอน', 'green'), stat(T.students, 'นักเรียน (คน)', ''), stat(T.submitPct === null ? '–' : T.submitPct + '%', 'อัตราส่งงาน', 'green'));
      var stats2 = el('div', 'stats');
      stats2.append(stat(T.risk, 'ต้องติดตาม (คน-วิชา)', 'red'), stat(T.waiting, 'งานรอตรวจ', 'amber'), stat(T.pending, 'รออนุมัติเข้าเรียน', 'amber'), stat(T.announced, 'วิชาที่ประกาศผลแล้ว', 'green'));
      var table = el('table', 'stack-sm'), th = el('tr', 'th');
      ['วิชา', 'ครู', 'นักเรียน', 'ส่งงาน', 'รอตรวจ', 'ต้องติดตาม', 'สถานะ'].forEach(function (h) { th.append(el('th', '', h)); });
      table.append(th);
      r.rows.forEach(function (x) {
        var tr = el('tr'), st = el('td');
        st.append(khit.chip(x.announced ? ['ประกาศผลแล้ว', 'ok'] : x.closed ? ['ปิดแล้ว', 'off'] : ['เปิดอยู่', 'wait']));
        function td(label, text) { var n = el('td', '', text); n.dataset.l = label; return n; }
        tr.append(td('วิชา', x.title), td('ครู', x.teacher), td('นักเรียน', x.students + (x.pending ? ' (+' + x.pending + ' รอ)' : '')),
          td('ส่งงาน', x.submitPct === null ? '–' : x.submitPct + '%'), td('รอตรวจ', x.waiting), td('ต้องติดตาม', x.risk), st);
        table.append(tr);
      });
      var wrap = el('div', 'card tablewrap'); wrap.append(table);
      var note = el('p', 'mut', 'อัตราส่งงาน = งานที่ส่งแล้ว ÷ (นักเรียน × งานที่เผยแพร่) ต้องติดตาม = มีงานค้างส่ง ช้ากว่าแผน หรือไม่ได้เข้าระบบเกิน 7 วัน');
      box.replaceChildren.apply(box, [head, stats, stats2, r.rows.length ? wrap : el('p', 'mut', 'ยังไม่มีวิชาในภาคเรียนนี้'), note].concat(r.admin ? [settingsCard(r.settings)] : []));
    });
  };
})();
