// ครูกรอกข้อมูลรายวิชา ; นักเรียนอ่านได้จากหน้าวิชา
(function () {
  var $ = khit.$, el = khit.el;

  // [ชื่อช่อง, ป้าย, จำนวนอักษรสูงสุด, จำนวนบรรทัด (0 = ช่องเดียว), ตัวอย่าง]
  var GROUPS = [
    ['ข้อมูลทั่วไป', [
      ['learningArea', 'กลุ่มสาระการเรียนรู้', 80, 0, 'เช่น การงานอาชีพ'],
      ['code', 'รหัสวิชา', 20, 0, 'เช่น ง22101'],
      ['title', 'ชื่อวิชา', 120, 0, ''],
      ['courseType', 'ประเภทรายวิชา', 40, 0, 'เช่น พื้นฐาน หรือ เพิ่มเติม'],
      ['level', 'ระดับชั้น', 40, 0, 'เช่น มัธยมศึกษาปีที่ 2'],
      ['term', 'ภาคเรียน/ปีการศึกษา', 20, 0, '2/2569'],
      ['credits', 'หน่วยกิต', 4, 0, 'เช่น 0.5'],
      ['hours', 'ชั่วโมงทั้งรายวิชา', 5, 0, 'เช่น 20'],
      ['rooms', 'ห้องที่เรียน', 80, 0, 'ม.2/1, ม.2/2']
    ]],
    ['คำอธิบายรายวิชา', [['about', 'คำอธิบายรายวิชา', 4000, 5, '']]],
    ['ตัวชี้วัดหรือผลการเรียนรู้', [['outcomes', 'พิมพ์ทีละข้อ ขึ้นบรรทัดใหม่', 6000, 6, '']]],
    ['คะแนนและการวัดผล', [['assessment', 'รายละเอียดคะแนนและการวัดผล', 4000, 4, 'เช่น ระหว่างเรียน 70 ปลายภาค 30 และเกณฑ์การตัดสิน']]],
    ['อื่น ๆ', [
      ['competencies', 'สมรรถนะและคุณลักษณะอันพึงประสงค์', 2000, 3, ''],
      ['materials', 'สื่อและอุปกรณ์ที่นักเรียนต้องเตรียม', 2000, 2, ''],
      ['contact', 'ช่องทางติดต่อครู และเวลาที่ครูตอบ', 1000, 2, '']
    ]]
  ];
  var WIDE = ['title'];

  function render(id, r) {
    var form = el('form', 'stack'), inputs = {};
    GROUPS.forEach(function (g) {
      var card = el('section', 'card'), row = el('div', 'formrow');
      card.append(el('h2', '', g[0]));
      g[1].forEach(function (f) {
        var label = el('label', 'field' + (f[3] || WIDE.indexOf(f[0]) >= 0 ? ' wide' : ''));
        var input = el(f[0] === 'term' ? 'select' : f[3] ? 'textarea' : 'input');
        if (f[3]) input.rows = f[3];
        var from = f[0] === 'title' || f[0] === 'code' || f[0] === 'term' || f[0] === 'rooms' ? r.course : r.info;
        var value = String(from[f[0]] === undefined ? '' : from[f[0]]);
        if (f[0] === 'term') khit.fillTerms(input, value, false);
        else { input.value = value; input.maxLength = f[2]; input.placeholder = f[4]; }
        if (f[0] === 'credits' || f[0] === 'hours') input.inputMode = 'decimal';
        if (f[0] === 'title') input.required = true;
        inputs[f[0]] = input;
        label.append(document.createTextNode(f[1]), input);
        row.append(label);
      });
      card.append(row);
      if (g[0] === 'ข้อมูลทั่วไป' && r.unitHours) card.append(el('p', 'mut', 'ชั่วโมงรวมของหน่วยในโครงสร้างรายวิชา: ' + r.unitHours + ' ชั่วโมง'));
      if (g[0] === 'คะแนนและการวัดผล') {
        var w = r.info.weights;
        card.append(el('p', 'mut', w.length ? 'สัดส่วนจากหน้าคะแนน (นักเรียนเห็นด้วย): ' + w.map(function (x) { return x.name + ' ' + x.weight + '%'; }).join(' · ')
          : 'ถ้าตั้งหมวดคะแนนในหน้าคะแนน สัดส่วนจะแสดงให้นักเรียนเห็นด้วย'), khit.link('btn tonal small', 'ไปหน้าคะแนน', '#grades/' + id));
      }
      form.append(card);
    });
    var save = el('button', 'btn', 'บันทึกข้อมูลรายวิชา'); save.type = 'submit';
    save.prepend(khit.icon('save'));
    var bar = el('div', 'savebar');
    bar.append(el('p', 'mut', 'ข้อมูลที่แก้จะยังไม่เปลี่ยนจนกว่าจะกดบันทึก'), save);
    form.append(bar);
    form.onsubmit = function (ev) {
      ev.preventDefault();
      var info = {};
      Object.keys(inputs).forEach(function (k) { info[k] = inputs[k].value; });
      save.disabled = true;
      khit.api('saveCourseInfo', { courseId: id, info: info }).then(function (res) {
        save.disabled = false;
        if (!res.ok) return khit.toast(res.error, true);
        khit.setCourse(res.course);
        khit.toast('บันทึกแล้ว');
      });
    };
    // คอมพิวเตอร์: ฟอร์มข้อมูลอยู่ซ้าย คำสั่งจัดการวิชาแยกโซนอยู่ขวา (บันทึก = ปลอดภัย, ปิดวิชา = ระวัง, ลบ = อันตราย)
    var side = el('div', 'sidecol sticky'), cols = el('div', 'cols info-cols');
    side.append(el('p', 'zonelabel', 'จัดการวิชา'), khit.shareCard(id, !!r.course.shared, !!r.course.template, !!khit.isAdmin), closing(id, r.course), khit.deleteCard(id, r.course));
    cols.append(form, side);
    $('info').replaceChildren(el('h1', '', 'ข้อมูลรายวิชา'), el('p', 'mut', 'นักเรียนในวิชาเปิดอ่านได้ ช่องที่เว้นว่างจะไม่แสดง'), cols);
  }

  // ปิดวิชาเมื่อจบเทอม: ข้อมูลยังอยู่ครบ เปิดกลับได้
  function closing(id, c) {
    var box = el('section', 'card zone caution');
    box.append(el('h2', '', c.closed ? 'วิชานี้ปิดแล้ว' : 'ปิดวิชา'));
    if (c.termEnded && !c.closed) box.append(el('p', 'warn', 'เลยวันจบภาคเรียนแล้ว'));
    box.append(el('p', 'mut', 'เมื่อปิด นักเรียนยังเปิดดูได้ แต่ส่งงาน ทำแบบทดสอบ และลงทะเบียนไม่ได้ คะแนนแก้ได้เฉพาะคนที่ติด ร (ตั้ง ร ในหน้าคะแนน)'));
    function set(closed, b) {
      b.disabled = true;
      khit.api('closeCourse', { courseId: id, closed: closed }).then(function (res) {
        if (!res.ok) { b.disabled = false; return khit.toast(res.error, true); }
        khit.setCourse(res.course);
        khit.toast(closed ? 'ปิดวิชาแล้ว' : 'เปิดวิชาแล้ว');
        khit.showInfo(id);
      });
    }
    var b = c.closed ? el('button', 'btn line', 'เปิดวิชาอีกครั้ง') : khit.confirmButton('ปิดวิชา', 'ยืนยันปิดวิชา', function (x) { set(true, x); });
    if (c.closed) { b.type = 'button'; b.onclick = function () { set(false, b); }; }
    box.append(b);
    return box;
  }

  khit.showInfo = function (id) {
    $('info').replaceChildren(el('div', 'sk'));
    khit.api('courseInfo', { courseId: id }).then(function (r) {
      if (location.hash !== '#info/' + id) return;
      if (!r.ok) return $('info').replaceChildren(el('p', 'mut', r.error));
      khit.setCourse(r.course);
      render(id, r);
    });
  };
})();
