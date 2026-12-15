// ภาคเรียน: ช่องเลือกเทอมของวิชา และหน้าตั้งช่วงรับลงทะเบียนของผู้ดูแล
(function () {
  var $ = khit.$, el = khit.el, cache = null, extra = {};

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
      var want = select.value || (useCurrent ? r.current : '');
      select.replaceChildren();
      add('', 'ไม่ระบุ');
      r.terms.forEach(function (t) { add(t.key, t.key + ' (' + day(t.start) + ' ถึง ' + day(t.end) + ')'); });
      if (want && !r.terms.some(function (t) { return t.key === want; })) add(want, want);
      select.value = want;
    });
  };

  function termRow(t, current, canEdit) {
    var row = el('details', 'term'), sum = el('summary', 'row'), who = el('span', 'who');
    row.open = !t.regStart;
    who.append(el('b', '', 'ภาคเรียน ' + t.key), el('p', 'mut', day(t.start) + ' ถึง ' + day(t.end)),
      el('p', 'mut', t.regStart ? 'รับลงทะเบียน ' + day(t.regStart) + ' ถึง ' + day(t.regEnd) : 'ยังไม่กำหนดช่วงรับ (รับตลอด)'));
    sum.append(who);
    if (t.key === current) sum.append(el('span', 'chip ok', 'เทอมนี้'));
    row.append(sum);
    if (!canEdit) return row;
    var form = el('form', 'formrow');
    var from = khit.datePicker('เปิดรับ', t.regStart || t.start), to = khit.datePicker('ปิดรับ', t.regEnd || t.start.slice(0, 8) + '15'); // ค่าตั้งต้น 2 สัปดาห์แรกของเทอม
    var save = el('button', 'btn', 'บันทึกช่วงรับ'); save.type = 'submit';
    function send(body, b) {
      b.disabled = true;
      khit.api('saveTerm', body).then(function (r) {
        b.disabled = false;
        if (!r.ok) return khit.toast(r.error, true);
        khit.toast('บันทึกแล้ว');
        khit.showTerms(true);
      });
    }
    form.append(from.box, to.box, save);
    if (t.regStart) {
      var clear = el('button', 'btn line', 'ยกเลิกช่วงรับ'); clear.type = 'button';
      clear.onclick = function () { send({ termKey: t.key, regStart: '', regEnd: '' }, clear); };
      form.append(clear);
    }
    form.onsubmit = function (ev) { ev.preventDefault(); send({ termKey: t.key, regStart: from.value(), regEnd: to.value() }, save); };
    row.append(form);
    return row;
  }

  khit.showTerms = function (fresh) {
    var box = $('terms');
    if (!box.children.length) box.replaceChildren(el('div', 'sk'));
    load(true).then(function (r) {
      if (!r.ok) { box.replaceChildren(el('p', 'mut', r.error)); return; }
      // แสดงเฉพาะเทอมที่ตั้งช่วงรับไว้ หรือที่เพิ่งเลือกเพิ่ม ; เทอมอื่นเลือกเพิ่มได้จากรายการ
      var shown = r.terms.filter(function (t) { return t.regStart || extra[t.key]; });
      var rest = r.terms.filter(function (t) { return shown.indexOf(t) < 0; });
      box.replaceChildren.apply(box, shown.map(function (t) { return termRow(t, r.current, r.canEdit); }));
      if (!shown.length) box.append(el('p', 'mut', 'ยังไม่ได้ตั้งช่วงรับลงทะเบียนของเทอมใด ตอนนี้รับสมัครได้ตลอดภาคเรียน'));
      var add = $('termAdd');
      $('termAddBox').hidden = !r.canEdit || !rest.length;
      add.replaceChildren();
      var first = el('option', '', 'เลือกเทอม'); first.value = ''; add.append(first);
      rest.forEach(function (t) { var o = el('option', '', t.key + ' (' + day(t.start) + ' ถึง ' + day(t.end) + ')'); o.value = t.key; add.append(o); });
      add.onchange = function () { if (add.value) { extra[add.value] = true; khit.showTerms(); } };
    });
  };
})();
