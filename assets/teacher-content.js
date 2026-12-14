// ครูจัดเนื้อหา: หน่วย รายการเรียน ลำดับ และการเผยแพร่
(function () {
  var $ = khit.$, el = khit.el;
  var courseId = '', data = null, editing = null; // editing = {unitId, itemId?} ของฟอร์มรายการที่เปิดอยู่

  function button(cls, text, onClick, label) {
    var b = el('button', cls, text);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    b.onclick = function () { onClick(b); };
    return b;
  }

  function send(action, body, b, done, after) {
    if (b) b.disabled = true;
    body.courseId = courseId;
    khit.api(action, body).then(function (r) {
      if (b) b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      if (done) khit.toast(done);
      if (after) after(r);
      load();
    });
  }

  function load() {
    var id = courseId;
    khit.api('content', { courseId: id }).then(function (r) {
      if (location.hash !== '#content/' + id) return;
      if (!r.ok) return $('content').replaceChildren(el('p', 'mut', r.error));
      data = r; render();
    });
  }

  function field(label, input, wide) {
    var l = el('label', 'field' + (wide ? ' wide' : ''));
    l.append(document.createTextNode(label), input);
    return l;
  }
  function input(value, max, placeholder) {
    var i = el('input');
    i.value = value || ''; i.maxLength = max; if (placeholder) i.placeholder = placeholder;
    return i;
  }
  function select(options, value) {
    var s = el('select');
    options.forEach(function (o) {
      var n = el('option', '', o[1]); n.value = o[0]; s.append(n);
    });
    if (value !== undefined) s.value = value;
    return s;
  }
  function check(text, on) {
    var l = el('label', 'check'), c = el('input');
    c.type = 'checkbox'; c.checked = on;
    l.append(c, document.createTextNode(text));
    return { box: l, input: c };
  }
  function itemForm(unit, item) {
    var f = el('form', 'formrow itemform');
    var kind = select(Object.keys(khit.kinds).map(function (k) { return [k, khit.kinds[k]]; }), item ? item.kind : 'video');
    var title = input(item && item.title, 160);
    title.required = true;
    var url = input(item && item.url, 500, 'https://');
    var note = el('textarea'); note.rows = 4; note.maxLength = 2000; note.value = item ? item.note : '';
    var live = khit.whenPicker('วันและเวลาเรียนสด', item && item.liveAt, 19, 0);
    var urlField = field('', url, true), noteField = field('', note, true);
    var req = check('ต้องเรียนจึงจะจบหน่วย', item ? item.required : true);
    // ส่วนของใบงาน/ภาระงาน
    var pick = select([['', 'สร้างงานใหม่']].concat((data.freeWorks || []).map(function (w) { return [w.workId, w.title]; })), '');
    var wName = input('', 160), wDetail = el('textarea'); wDetail.rows = 4; wDetail.maxLength = 3000;
    var wMax = input('10', 7); wMax.inputMode = 'decimal';
    var wMode = select([['submit', 'นักเรียนส่งภาพ'], ['manual', 'ครูกรอกคะแนนเอง (เช่น สอบปฏิบัติ)']], 'submit');
    var cats = data.categories || [];
    var wCat = select([['', 'ไม่ระบุ']].concat(cats.map(function (c) { return [c.id, c.name]; })), cats.length ? cats[0].id : '');
    var wHasDue = check('มีกำหนดส่ง', false);
    var wDue = khit.whenPicker('กำหนดส่ง', '', 23, 59);
    var linked = item && item.kind === 'work';
    var pickField = field('เลือกงาน', pick, true), newWork = el('div', 'formrow wide');
    var catField = field('หมวดคะแนน', wCat);
    catField.hidden = !cats.length;
    newWork.append(field('ชื่องาน', wName, true), field('คำสั่งงาน', wDetail, true), field('คะแนนเต็ม', wMax),
      field('วิธีรับงาน', wMode), catField, wHasDue.box, wDue.box);
    var openWork = el('a', 'btn line', 'แก้ไขรายละเอียดงาน / ตรวจงาน');
    if (linked) openWork.href = '#work/' + courseId + '/' + item.refId;
    pick.onchange = wHasDue.input.onchange = function () { sync(); };
    var titleField = field('ชื่อรายการ', title);
    function sync() {
      var k = kind.value, isWork = k === 'work';
      title.required = !isWork;
      titleField.hidden = isWork;
      pickField.hidden = !isWork || linked;
      newWork.hidden = !isWork || linked || !!pick.value;
      wDue.box.hidden = !wHasDue.input.checked;
      openWork.hidden = !(isWork && linked);
      urlField.firstChild.textContent = k === 'video' ? 'ลิงก์วิดีโอ' : k === 'live' ? 'ลิงก์ห้องเรียนสด (ใส่ภายหลังได้)' : 'ลิงก์';
      urlField.hidden = k === 'note' || isWork;
      noteField.hidden = isWork;
      noteField.firstChild.textContent = k === 'note' ? 'ข้อความ' : 'คำแนะนำสำหรับนักเรียน';
      live.box.hidden = k !== 'live';
    }
    kind.onchange = sync;
    var save = el('button', 'btn', 'บันทึก'); save.type = 'submit';
    if (linked) kind.disabled = true;
    f.append(field('ชนิด', kind), titleField, pickField, newWork, openWork, urlField, live.box, noteField, req.box, save,
      button('btn line', 'ยกเลิก', function () { editing = null; render(); }));
    sync();
    f.onsubmit = function (ev) {
      ev.preventDefault();
      if (kind.value === 'work') {
        return send('saveItem', {
          unitId: unit.unitId, itemId: item ? item.itemId : '', kind: 'work', refId: linked ? item.refId : pick.value,
          work: linked || pick.value ? null : {
            title: wName.value, detail: wDetail.value, maxScore: wMax.value.trim(), mode: wMode.value, categoryId: wCat.value,
            dueAt: wHasDue.input.checked ? wDue.value() : ''
          },
          required: req.input.checked
        }, save, 'บันทึกแล้ว', function () { editing = null; });
      }
      send('saveItem', {
        unitId: unit.unitId, itemId: item ? item.itemId : '', kind: kind.value, title: title.value,
        url: kind.value === 'note' ? '' : url.value, note: note.value,
        liveAt: kind.value === 'live' ? live.value() : '', required: req.input.checked
      }, save, 'บันทึกแล้ว', function () { editing = null; });
    };
    return f;
  }

  function movers(target, id, index, total) {
    var up = button('btn line small', '↑', function (b) { send('moveContent', { target: target, id: id, dir: -1 }, b); }, 'เลื่อนขึ้น');
    var down = button('btn line small', '↓', function (b) { send('moveContent', { target: target, id: id, dir: 1 }, b); }, 'เลื่อนลง');
    up.disabled = index === 0; down.disabled = index === total - 1;
    return [up, down];
  }

  function remover(target, id) {
    var b = khit.confirmButton('ลบ', 'ยืนยันลบ', function (x) { send('deleteContent', { target: target, id: id }, x, 'ลบแล้ว'); });
    b.classList.add('small');
    return b;
  }

  function unitCard(u, index) {
    var box = el('section', 'card');
    var head = el('form', 'formrow');
    var title = input(u.title, 120); title.required = true;
    var weeks = input(String(u.weeks || ''), 2); weeks.inputMode = 'numeric';
    var hours = input(String(u.hours || ''), 5); hours.inputMode = 'decimal';
    var save = el('button', 'btn line', 'บันทึกหน่วย'); save.type = 'submit';
    var wf = field('ใช้เวลา (สัปดาห์)', weeks), hf = field('ชั่วโมงเรียน', hours);
    wf.classList.add('num'); hf.classList.add('num');
    head.append(field('หน่วยที่ ' + (index + 1), title), wf, hf, save);
    head.onsubmit = function (ev) {
      ev.preventDefault();
      send('saveUnit', { unitId: u.unitId, title: title.value, published: u.published, weeks: weeks.value.trim(), hours: hours.value.trim() }, save, 'บันทึกแล้ว');
    };
    var tools = el('div', 'tools');
    tools.append(el('span', 'chip ' + (u.published ? 'ok' : 'off'), u.published ? 'เผยแพร่แล้ว' : 'ฉบับร่าง'),
      button('btn line small', u.published ? 'ซ่อนเป็นร่าง' : 'เผยแพร่', function (b) {
        send('saveUnit', { unitId: u.unitId, title: u.title, published: !u.published }, b, 'บันทึกแล้ว');
      }));
    movers('unit', u.unitId, index, data.units.length).forEach(function (b) { tools.append(b); });
    tools.append(remover('unit', u.unitId));
    box.append(head, tools);
    if (!u.items.length) box.append(el('p', 'mut', 'ยังไม่มีรายการ'));
    u.items.forEach(function (it, n) {
      if (editing && editing.itemId === it.itemId) return box.append(itemForm(u, it));
      var row = el('div', 'row'), who = el('div', 'who');
      who.append(el('b', '', it.title),
        el('p', 'mut', [khit.kinds[it.kind], khit.thaiWhen(it.liveAt), it.maxScore ? it.maxScore + ' คะแนน' : '',
          it.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(it.dueAt) : '', it.required ? '' : 'ไม่บังคับ'].filter(Boolean).join(' · ')));
      var acts = el('div', 'tools acts');
      movers('item', it.itemId, n, u.items.length).forEach(function (b) { acts.append(b); });
      if (it.kind === 'work') {
        var go = el('a', 'btn teal small', 'ตรวจงาน');
        go.href = '#work/' + courseId + '/' + it.refId;
        acts.append(go);
      }
      acts.append(button('btn line small', 'แก้ไข', function () { editing = { unitId: u.unitId, itemId: it.itemId }; render(); }),
        remover('item', it.itemId));
      row.append(who, acts);
      box.append(row);
    });
    if (editing && editing.unitId === u.unitId && !editing.itemId) box.append(itemForm(u));
    else box.append(button('btn line add', 'เพิ่มรายการ', function () { editing = { unitId: u.unitId }; render(); }));
    return box;
  }

  function render() {
    var head = el('section', 'card course');
    head.style.borderLeftColor = data.course.color;
    var seq = check('ต้องเรียนตามลำดับหน่วย', data.course.sequential);
    seq.input.onchange = function () { send('setSequential', { sequential: seq.input.checked }, seq.input, 'บันทึกแล้ว'); };
    head.append(el('h2', '', 'เนื้อหา · ' + data.course.title),
      el('p', 'mut', 'จำนวนสัปดาห์ใช้คิดกำหนดส่งของนักเรียนที่มีแผนรายคน'), seq.box);
    var add = el('form', 'card formrow');
    var title = input('', 120, 'เช่น อาหารจานเดียว'); title.required = true;
    var btn = el('button', 'btn', 'เพิ่มหน่วย'); btn.type = 'submit';
    add.append(field('ชื่อหน่วยใหม่', title), btn);
    add.onsubmit = function (ev) {
      ev.preventDefault();
      send('saveUnit', { title: title.value, published: false }, btn, 'เพิ่มหน่วยแล้ว (ฉบับร่าง)');
    };
    var box = $('content');
    box.replaceChildren.apply(box, [head].concat(data.units.map(unitCard), [add]));
  }

  khit.showContent = function (id) {
    if (id !== courseId) { courseId = id; editing = null; }
    $('content').replaceChildren(el('div', 'sk'));
    load();
  };
})();
