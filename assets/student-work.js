// นักเรียน: งานที่มอบหมาย ส่งภาพ และดูคะแนน
(function () {
  var $ = khit.$, el = khit.el;
  var MAX = 5;

  function link(cls, text, href) { var a = el('a', cls, text); a.href = href; return a; }

  // รายการงานในหน้าวิชา
  khit.workList = function (courseId) {
    var box = el('section', 'card');
    box.append(el('h2', '', 'งานของฉัน'), el('div', 'sk'));
    khit.api('myWorks', { courseId: courseId }).then(function (r) {
      box.replaceChildren(el('h2', '', 'งานของฉัน'));
      if (!r.ok) return box.append(el('p', 'mut', r.error));
      if (!r.works.length) return box.append(el('p', 'mut', 'ยังไม่มีงานที่มอบหมาย'));
      box.append(el('p', 'mut', 'คะแนนที่ตรวจแล้ว ' + r.earned + ' จาก ' + r.max + (r.grade ? ' · คะแนนรวม ' + (r.grade.total === null ? '–' : r.grade.total) + ' · ผล ' + r.grade.result : '')));
      r.works.forEach(function (w) {
        var row = link('row item', '', '#work/' + courseId + '/' + w.workId), who = el('div', 'who'), label = khit.subLabel(w.sub);
        who.append(el('b', '', w.title), el('p', 'mut', [w.maxScore + ' คะแนน', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · ')));
        row.append(who);
        if (w.sub && w.sub.status === 'graded') row.append(el('b', '', w.sub.score + ' / ' + w.maxScore));
        else if (w.mode === 'submit') row.append(el('span', 'chip ' + label[1], label[0]));
        box.append(row);
      });
    });
    return box;
  };

  // ย่อภาพและแปลงเป็น JPEG ก่อนส่ง คืน base64
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(); };
      img.src = url;
    });
  }

  function submitForm(courseId, w) {
    var box = el('section', 'card formrow'), chosen = [];
    var pick = el('input'); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true;
    var pickLabel = el('label', 'btn line', 'เลือกภาพหรือถ่ายภาพ'); pickLabel.append(pick); pick.className = 'file';
    var preview = el('div', 'photos'), note = el('textarea'); note.rows = 2; note.maxLength = 500;
    var noteField = el('label', 'field wide'); noteField.append(document.createTextNode('ข้อความถึงครู (ไม่บังคับ)'), note);
    var send = el('button', 'btn teal', 'ส่งงาน'); send.type = 'button'; send.disabled = true;

    // ข้อความผิดพลาดค้างไว้ใต้ปุ่ม ไม่หายเองแบบ toast
    var msg = el('p', 'warn wide'); msg.hidden = true; msg.setAttribute('role', 'alert');
    function fail(text) { msg.textContent = text; msg.hidden = false; }

    function redraw() {
      send.disabled = !chosen.length;
      preview.replaceChildren.apply(preview, chosen.map(function (data, i) {
        var cell = el('figure'), img = el('img'), del = el('button', 'btn line small', 'เอาออก');
        img.src = 'data:image/jpeg;base64,' + data; img.alt = 'ภาพที่เลือก ' + (i + 1);
        del.type = 'button'; del.onclick = function () { chosen.splice(i, 1); redraw(); };
        cell.append(img, del);
        return cell;
      }));
    }
    pick.onchange = function () {
      var files = Array.prototype.slice.call(pick.files);
      pick.value = '';
      if (chosen.length + files.length > MAX) khit.toast('แนบได้ไม่เกิน ' + MAX + ' ภาพ', true);
      files.slice(0, MAX - chosen.length).reduce(function (p, f) {
        return p.then(function () {
          return shrink(f).then(function (d) { chosen.push(d); redraw(); }, function () { fail('เปิดไฟล์ภาพนี้ไม่ได้ (' + f.name + ') ลองใช้ภาพ JPG หรือ PNG'); });
        });
      }, Promise.resolve());
    };
    send.onclick = function () {
      send.disabled = true; send.textContent = 'กำลังส่ง...'; msg.hidden = true;
      khit.api('submit', { courseId: courseId, workId: w.workId, photos: chosen, note: note.value }).then(function (r) {
        send.textContent = 'ส่งงาน';
        if (!r.ok) { send.disabled = false; return fail('ส่งงานไม่สำเร็จ: ' + r.error); }
        khit.toast('ส่งงานแล้ว'); khit.showStudentWork(courseId, w.workId);
      });
    };
    box.append(el('h2', 'wide', w.sub && w.sub.photoCount ? 'ส่งใหม่ (แทนภาพเดิม)' : 'ส่งงาน'),
      el('p', 'mut wide', 'แนบภาพ 1 ถึง ' + MAX + ' ภาพ'), pickLabel, preview, noteField, send, msg);
    return box;
  }

  khit.showStudentWork = function (courseId, workId) {
    var want = location.hash;
    var back = link('btn line', 'กลับไปหน้าวิชา', '#course/' + courseId);
    $('course').replaceChildren(el('div', 'sk'));
    khit.api('myWorks', { courseId: courseId }).then(function (r) {
      if (location.hash !== want) return;
      var w = r.ok && r.works.filter(function (x) { return x.workId === workId; })[0];
      if (!w) return $('course').replaceChildren(back, el('p', 'mut', r.ok ? 'ไม่พบงานนี้' : r.error));
      var label = khit.subLabel(w.sub), head = el('section', 'card lesson');
      head.append(el('h2', '', w.title), el('p', 'mut', [w.maxScore + ' คะแนน', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · ')));
      if (w.detail) head.append(el('p', 'note', w.detail));
      if (w.mode === 'submit' || (w.sub && w.sub.status === 'graded')) head.append(el('span', 'chip ' + label[1], label[0]));
      var nodes = [back, head];
      if (w.sub && (w.sub.status === 'graded' || w.sub.status === 'returned')) {
        var res = el('section', 'card lesson');
        if (w.sub.status === 'graded') res.append(el('p', 'bigscore', w.sub.score + ' / ' + w.maxScore));
        if (w.sub.feedback) res.append(el('p', 'note', 'ครู: ' + w.sub.feedback));
        nodes.push(res);
      }
      if (w.sub && w.sub.photoCount) {
        var mine = el('section', 'card');
        mine.append(el('h2', '', 'ภาพที่ส่งแล้ว'), khit.photos(w.sub));
        nodes.push(mine);
      }
      if (w.mode === 'manual') { if (!w.sub || w.sub.status !== 'graded') nodes.push(el('p', 'mut', 'งานนี้ครูให้คะแนนโดยตรง ไม่ต้องส่งภาพ')); }
      else if (!w.sub || w.sub.status !== 'graded') nodes.push(submitForm(courseId, w));
      $('course').replaceChildren.apply($('course'), nodes);
    });
  };
})();
