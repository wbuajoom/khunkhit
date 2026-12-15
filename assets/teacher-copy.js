// ครู: คัดลอกวิชา แชร์โครงสร้าง และ QR ลิงก์เชิญ
(function () {
  var $ = khit.$, el = khit.el;

  // QR ลิงก์เชิญ: วาดบน canvas (ไลบรารี qrcode-generator ในไฟล์ assets/qrcode.js)
  khit.qrCanvas = function (text, size) {
    var qr = qrcode(0, 'M'), canvas = el('canvas', 'qr');
    qr.addData(text); qr.make();
    var n = qr.getModuleCount(), quiet = 4, cell = Math.max(2, Math.floor((size || 240) / (n + quiet * 2)));
    canvas.width = canvas.height = cell * (n + quiet * 2);
    var g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#000';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'QR code ลิงก์เชิญเข้าเรียน');
    return canvas;
  };
  khit.qrDownload = function (canvas, name) {
    canvas.toBlob(function (blob) {
      var a = document.createElement('a'), url = URL.createObjectURL(blob);
      a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, 'image/png');
  };

  // การ์ดแชร์โครงสร้าง (ใช้ในหน้าข้อมูลรายวิชา)
  khit.shareCard = function (id, shared, template, isAdmin) {
    var box = el('section', 'card'), l = el('label', 'check'), i = el('input'), text = el('span', '', 'ให้ครูท่านอื่นคัดลอกโครงสร้างวิชานี้ได้');
    box.append(el('h2', '', 'แชร์โครงสร้างวิชา'));
    i.type = 'checkbox'; i.checked = shared;
    text.append(el('small', '', 'ครูท่านอื่นเห็นชื่อวิชา หน่วย ใบงานและแบบทดสอบ แล้วคัดลอกไปปรับใช้ได้ ไม่เห็นนักเรียน คะแนน หรือช่องทางติดต่อของคุณ'));
    i.onchange = function () {
      i.disabled = true;
      khit.api('shareStructure', { courseId: id, shared: i.checked }).then(function (r) {
        i.disabled = false;
        if (!r.ok) { i.checked = !i.checked; return khit.toast(r.error, true); }
        khit.toast(r.shared ? 'แชร์โครงสร้างแล้ว' : 'เลิกแชร์แล้ว');
      });
    };
    l.append(i, text);
    box.append(l);
    if (isAdmin) {
      var tl = el('label', 'check'), ti = el('input'), tt = el('span', '', 'ตั้งเป็นเทมเพลตของโรงเรียน (ผู้ดูแล)');
      ti.type = 'checkbox'; ti.checked = !!template;
      tt.append(el('small', '', 'ครูทุกคนเห็นในหน้าคัดลอกวิชา ใช้เป็นต้นแบบให้ครูใหม่ เจ้าของวิชายกเลิกเองไม่ได้'));
      ti.onchange = function () {
        ti.disabled = true;
        khit.api('setTemplate', { courseId: id, on: ti.checked }).then(function (r) {
          ti.disabled = false;
          if (!r.ok) { ti.checked = !ti.checked; return khit.toast(r.error, true); }
          if (r.template) i.checked = true;
          khit.toast(r.template ? 'ตั้งเป็นเทมเพลตแล้ว' : 'เลิกเป็นเทมเพลตแล้ว');
        });
      };
      tl.append(ti, tt);
      box.append(tl);
    }
    box.append(khit.link('btn line', 'คัดลอกวิชานี้เป็นวิชาใหม่', '#copy/' + id));
    return box;
  };

  // #copy หรือ #copy/<รหัสวิชา>
  khit.showCopy = function (id) {
    var box = $('copyPage');
    box.replaceChildren(el('h1', '', 'คัดลอกวิชา'), el('div', 'sk'));
    khit.api('copySources').then(function (r) {
      if (location.hash.slice(1).split('/')[0] !== 'copy') return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      var card = el('form', 'card formrow'), pick = el('select'), title = el('input'), term = el('select');
      var starter = { courseId: 'starter', title: 'วิชาตัวอย่างเริ่มต้น (มีหน่วย ใบงาน แบบทดสอบให้แก้ต่อ)', term: '', teacherName: '', units: r.starter.units, works: r.starter.works };
      var all = [starter].concat(r.templates || [], r.mine, r.shared);
      function group(label, list) {
        if (!list.length) return;
        var g = el('optgroup'); g.label = label;
        list.forEach(function (c) {
          var o = el('option', '', c.title + (c.term ? ' (' + c.term + ')' : '') + (c.teacherName && label !== 'วิชาของฉัน' && label !== 'เทมเพลตของโรงเรียน' ? ' · ครู' + c.teacherName : ''));
          o.value = c.courseId; g.append(o);
        });
        pick.append(g);
      }
      group('เริ่มต้นเร็ว', [starter]); group('เทมเพลตของโรงเรียน', r.templates || []); group('วิชาของฉัน', r.mine); group('แชร์โดยครูท่านอื่น', r.shared);
      if (!all.length) return box.replaceChildren(el('h1', '', 'คัดลอกวิชา'), el('p', 'mut', 'ยังไม่มีวิชาให้คัดลอก ต้องสร้างวิชาของตัวเองหรือรอครูท่านอื่นแชร์โครงสร้าง'), khit.link('btn line', 'กลับ', '#'));
      if (id && all.some(function (c) { return c.courseId === id; })) pick.value = id;
      var info = el('p', 'mut wide');
      function sync() {
        var c = all.filter(function (x) { return x.courseId === pick.value; })[0];
        title.value = c.courseId === 'starter' ? 'วิชาใหม่ของฉัน' : 'สำเนา ' + c.title; title.maxLength = 120;
        info.textContent = 'จะคัดลอก ' + c.units + ' หน่วย และใบงาน/แบบทดสอบ ' + c.works + ' ชิ้น พร้อมเกณฑ์คะแนน หน่วยทั้งหมดเป็นฉบับร่าง ต้องตรวจแล้วเผยแพร่เอง ไม่คัดลอกนักเรียน คะแนน ประกาศ กำหนดส่ง และวันนัดหมาย';
      }
      pick.onchange = sync; sync();
      khit.fillTerms(term, '', true);
      var save = el('button', 'btn', 'คัดลอกวิชา'); save.type = 'submit';
      function field(label, input, wide) { var l = el('label', 'field' + (wide ? ' wide' : '')); l.append(document.createTextNode(label), input); return l; }
      card.append(field('คัดลอกจาก', pick, true), field('ชื่อวิชาใหม่', title, true), field('ภาคเรียน/ปีการศึกษา', term), info, save, khit.link('btn line', 'ยกเลิก', '#'));
      card.onsubmit = function (ev) {
        ev.preventDefault();
        save.disabled = true;
        khit.api('copyCourse', { courseId: pick.value, title: title.value, term: term.value }).then(function (res) {
          save.disabled = false;
          if (!res.ok) return khit.toast(res.error, true);
          khit.toast('คัดลอกแล้ว ตรวจหน่วยแล้วเผยแพร่เมื่อพร้อม');
          location.hash = 'content/' + res.courseId;
        });
      };
      box.replaceChildren(el('h1', '', 'คัดลอกวิชา'), card);
    });
  };
})();
