// ภาคเรียน: ช่องเลือกเทอมของวิชา และหน้าตั้งช่วงรับลงทะเบียนของผู้ดูแล
(function () {
  var $ = khit.$, el = khit.el, cache = null;

  function load(fresh) {
    if (cache && !fresh) return Promise.resolve(cache);
    return khit.api('terms').then(function (r) { if (r.ok) cache = r; return r; });
  }
  function day(d) { return khit.thaiDate(d); }

  // เติมรายการเทอมให้ select ; value ว่าง = เทอมปัจจุบัน (เฉพาะวิชาใหม่)
  khit.fillTerms = function (select, value, useCurrent) {
    function add(v, text) { var o = el('option', '', text); o.value = v; select.append(o); }
    select.replaceChildren();
    if (value) add(value, value);
    select.value = value || '';
    load().then(function (r) {
      if (!r.ok) return khit.toast(r.error, true);
      var want = select.value || (useCurrent && r.terms.some(function (t) { return t.key === r.current; }) ? r.current : '');
      select.replaceChildren();
      add('', 'ไม่ระบุ');
      r.terms.forEach(function (t) { add(t.key, t.key + ' (' + day(t.start) + ' ถึง ' + day(t.end) + ')'); });
      if (want && !r.terms.some(function (t) { return t.key === want; })) add(want, want);
      select.value = want;
    });
  };

  function send(name, body, b) {
    b.disabled = true;
    khit.api(name, body).then(function (r) {
      b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      khit.toast('บันทึกแล้ว');
      khit.showTerms();
    });
  }

  function termRow(t, current, canEdit) {
    var row = el('details', 'term'), sum = el('summary', 'row'), who = el('span', 'who');
    who.append(el('b', '', 'ภาคเรียน ' + t.key), el('p', 'mut', day(t.start) + ' ถึง ' + day(t.end)),
      el('p', 'mut', t.regStart ? 'รับลงทะเบียน ' + day(t.regStart) + ' ถึง ' + day(t.regEnd) : 'ไม่จำกัดช่วงรับ (รับตลอดภาคเรียน)'));
    sum.append(who);
    if (t.key === current) sum.append(el('span', 'chip ok', 'เทอมนี้'));
    row.append(sum);
    if (!canEdit) return row;
    if (t.custom) {
      var dates = el('form', 'formrow');
      var open = khit.datePicker('เปิดเทอม', t.start), close = khit.datePicker('ปิดเทอม', t.end);
      var saveDates = el('button', 'btn', 'บันทึกวันเปิด-ปิดเทอม'); saveDates.type = 'submit';
      dates.append(open.box, close.box, saveDates);
      dates.onsubmit = function (ev) { ev.preventDefault(); send('saveTerm', { termKey: t.key, start: open.value(), end: close.value() }, saveDates); };
      row.append(dates);
    }
    var form = el('form', 'formrow');
    var from = khit.datePicker('เปิดรับลงทะเบียน', t.regStart || t.start), to = khit.datePicker('ปิดรับลงทะเบียน', t.regEnd || t.start.slice(0, 8) + '15');
    var save = el('button', 'btn line', 'บันทึกช่วงรับ'); save.type = 'submit';
    form.append(from.box, to.box, save);
    if (t.regStart) {
      var clear = el('button', 'btn line', 'ยกเลิกช่วงรับ'); clear.type = 'button';
      clear.onclick = function () { send('saveTerm', { termKey: t.key, regStart: '', regEnd: '' }, clear); };
      form.append(clear);
    }
    form.onsubmit = function (ev) { ev.preventDefault(); send('saveTerm', { termKey: t.key, regStart: from.value(), regEnd: to.value() }, save); };
    row.append(form);
    if (t.custom) {
      var hide = el('button', 'btn line', 'ซ่อนเทอมนี้'); hide.type = 'button';
      hide.onclick = function () { send('hideTerm', { termKey: t.key, hidden: true }, hide); };
      row.append(hide);
    }
    return row;
  }

  khit.showTerms = function () {
    var box = $('terms');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    load(true).then(function (r) {
      if (!r.ok) { box.replaceChildren(el('p', 'mut', r.error)); return; }
      $('yearForm').hidden = !r.canEdit;
      box.replaceChildren.apply(box, r.terms.map(function (t) { return termRow(t, r.current, r.canEdit); }));
      if (!r.custom) box.prepend(el('p', 'mut', 'ตอนนี้ใช้เทอมอัตโนมัติ (เทอมก่อน เทอมนี้ และ 2 เทอมถัดไป) เมื่อเพิ่มปีการศึกษา ครูจะเลือกได้เฉพาะเทอมที่เพิ่มไว้'));
      var hid = r.hidden || [], hbox = $('termHiddenList');
      $('termHidden').hidden = !hid.length;
      hbox.replaceChildren.apply(hbox, hid.map(function (t) {
        var line = el('div', 'row'), who = el('span', 'who'), back = el('button', 'btn line', 'เอากลับมา'); back.type = 'button';
        who.append(el('b', '', 'ภาคเรียน ' + t.key), el('p', 'mut', day(t.start) + ' ถึง ' + day(t.end)));
        back.onclick = function () { send('hideTerm', { termKey: t.key, hidden: false }, back); };
        line.append(who, back);
        return line;
      }));
    });
  };

  var yearForm = $('yearForm');
  yearForm.onsubmit = function (ev) {
    ev.preventDefault();
    var b = yearForm.querySelector('button');
    b.disabled = true;
    khit.api('addYear', { year: yearForm.elements.year.value.trim() }).then(function (r) {
      b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      yearForm.reset();
      khit.toast('เพิ่มปีการศึกษาแล้ว');
      cache = null;
      khit.showTerms();
    });
  };
})();
