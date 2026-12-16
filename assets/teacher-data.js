// ลบข้อมูลถาวร: ผู้ดูแลลบข้อมูลนักเรียนรายคน ; เจ้าของวิชาลบวิชาที่ปิดแล้ว
(function () {
  var $ = khit.$, el = khit.el;

  function field(label, input) { var l = el('label', 'field wide'); l.append(document.createTextNode(label), input); return l; }

  khit.showData = function () {
    var box = $('dataAdmin');
    var head = el('div', 'head');
    head.append(el('h1', '', 'ข้อมูลนักเรียน'), khit.link('btn line', 'กลับไปจัดการผู้ใช้งาน', '#teachers'));
    var card = el('section', 'card'), form = el('form', 'formrow'), email = el('input'), find = el('button', 'btn', 'ค้นหา');
    email.type = 'email'; email.required = true; email.placeholder = 'name@bp-school.ac.th';
    find.type = 'submit';
    card.append(el('p', 'mut', 'ใช้เมื่อนักเรียนขอให้ลบข้อมูล หรือครบกำหนดเก็บข้อมูล ลบแล้วกู้คืนไม่ได้ ชุดสำรองรายวัน 14 วันและรายเดือน 6 เดือนยังมีข้อมูลเดิมจนกว่าจะถูกลบตามรอบ'));
    form.append(field('อีเมลของนักเรียน', email), find);
    card.append(form);
    var result = el('div', 'stack');
    form.onsubmit = function (ev) {
      ev.preventDefault();
      find.disabled = true;
      khit.api('studentData', { email: email.value }).then(function (r) {
        find.disabled = false;
        if (!r.ok) { result.replaceChildren(); return khit.toast(r.error, true); }
        var sum = el('section', 'card');
        sum.append(el('h2', '', 'ข้อมูลของ ' + r.email));
        sum.append(el('p', 'mut', r.names.length ? 'ชื่อที่ลงทะเบียน: ' + r.names.join(', ') : 'ไม่พบข้อมูลของอีเมลนี้'));
        var list = el('div', 'list');
        r.enrollments.forEach(function (e) {
          var row = el('div', 'row'), who = el('span', 'who', e.title);
          who.append(el('p', 'mut', [e.term, e.status].filter(Boolean).join(' · ')));
          row.append(who); list.append(row);
        });
        sum.append(list, el('p', '', 'งานที่ส่ง ' + r.submissions + ' ชิ้น · ไฟล์และรูปใน Drive ' + r.files + ' ไฟล์ · บทเรียนที่เปิด ' + r.progress + ' รายการ'));
        if (r.enrollments.length || r.submissions || r.progress) {
          var sure = el('input');
          sure.placeholder = 'พิมพ์อีเมลนี้เพื่อยืนยัน';
          var del = el('button', 'btn danger', 'ลบข้อมูลนักเรียนคนนี้ถาวร'); del.type = 'button';
          del.onclick = function () {
            del.disabled = true;
            khit.api('deleteStudent', { email: r.email, confirm: sure.value }).then(function (res) {
              del.disabled = false;
              if (!res.ok) return khit.toast(res.error, true);
              khit.toast('ลบข้อมูลแล้ว');
              result.replaceChildren();
              email.value = '';
            });
          };
          sum.append(field('ยืนยันการลบ', sure), del);
        }
        result.replaceChildren(sum);
      });
    };
    box.replaceChildren(head, card, result);
  };

  // สถานะอีเมลแจ้งเตือน (โควตาส่งต่อวันของบัญชีเจ้าของสคริปต์)
  khit.showMailStatus = function () {
    var box = $('mailStatus');
    box.replaceChildren(el('h2', '', 'อีเมลแจ้งเตือน'), el('p', 'mut', 'กำลังโหลด'));
    khit.api('mailStatus', {}).then(function (r) {
      if (!r.ok) return box.replaceChildren(el('h2', '', 'อีเมลแจ้งเตือน'), el('p', 'mut', r.error));
      var low = r.quota < 20 || r.queued > r.quota;
      box.replaceChildren(el('h2', '', 'อีเมลแจ้งเตือน'),
        el('p', '', 'โควตาที่ส่งได้อีกวันนี้ ' + r.quota + ' ฉบับ · รอส่ง ' + r.queued + ' ฉบับ · ส่งไม่สำเร็จ ' + r.failed + ' ฉบับ'),
        el('p', low ? 'warn' : 'mut', low ? 'โควตาใกล้หมดหรือน้อยกว่าที่รอส่ง ฉบับที่เหลือจะถูกส่งในวันถัดไปโดยอัตโนมัติ' : 'ระบบส่งทุก 5 นาที ถ้าโควตาหมดจะรอส่งวันถัดไป'));
    });
  };

  // การ์ดลบวิชา (หน้าข้อมูลรายวิชา): ต้องปิดวิชาก่อนและพิมพ์ชื่อวิชายืนยัน
  khit.deleteCard = function (id, c) {
    var box = el('section', 'card zone danger');
    box.append(el('h2', '', 'ลบวิชาถาวร'));
    if (!c.closed) {
      box.append(el('p', 'mut', 'ปิดวิชาก่อน จึงจะลบได้'));
      return box;
    }
    var sure = el('input'), del = el('button', 'btn danger', 'ลบวิชานี้ถาวร');
    sure.placeholder = 'พิมพ์ชื่อวิชาเพื่อยืนยัน'; del.type = 'button';
    box.append(el('p', 'mut', 'ลบวิชา หน่วย ใบงาน คำตอบ คะแนน นักเรียนในวิชา และไฟล์ที่นักเรียนส่งทั้งหมด กู้คืนไม่ได้ ถ้าต้องการเก็บโครงสร้างไว้ใช้ต่อ ให้คัดลอกวิชาก่อน'),
      field('ชื่อวิชา: ' + c.title, sure), del);
    del.onclick = function () {
      del.disabled = true;
      khit.api('deleteCourse', { courseId: id, confirm: sure.value }).then(function (r) {
        del.disabled = false;
        if (!r.ok) return khit.toast(r.error, true);
        khit.toast('ลบวิชาแล้ว');
        location.hash = '';
      });
    };
    return box;
  };
})();
