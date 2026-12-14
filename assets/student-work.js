// นักเรียน: งานที่มอบหมาย ส่งภาพ และดูคะแนน
(function () {
  var $ = khit.$, el = khit.el;
  var MAX = 5;

  var link = khit.link;

  // หน้างานของฉัน: ต้องทำ / ส่งแล้ว (ข้อมูลมาพร้อม myPath จึงไม่ต้องขอซ้ำ)
  khit.workList = function (courseId, r) {
    var nodes = [el('h1', 'plain', 'งานของฉัน')];
    if (!r || !r.ok) return nodes.concat(el('p', 'mut', (r && r.error) || 'หลังบ้านยังไม่ได้อัปเดต'));
    if (!r.works.length) return nodes.concat(el('p', 'mut', 'ยังไม่มีงานที่มอบหมาย'));
    var todo = [], sent = [], direct = [];
    r.works.forEach(function (w) {
      var s = w.sub ? w.sub.status : 'none';
      if (s === 'graded' || s === 'submitted') sent.push(w); else (w.mode === 'submit' ? todo : direct).push(w);
    });
    todo.sort(function (a, b) { return (a.dueAt || '9999').localeCompare(b.dueAt || '9999'); });
    [['ต้องทำ', todo], ['ส่งแล้ว', sent], ['ครูให้คะแนนโดยตรง', direct]].forEach(function (group) {
      if (!group[1].length) return;
      nodes.push(el('h2', '', group[0]));
      group[1].forEach(function (w) {
        var card = link('card', '', '#work/' + courseId + '/' + w.workId), top = el('div', 'line2'), who = el('div');
        var graded = w.sub && w.sub.status === 'graded';
        who.append(el('b', '', w.title), el('p', 'mut', graded ? w.sub.score + ' จาก ' + w.maxScore + ' คะแนน'
          : [w.maxScore + ' คะแนน', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · ')));
        top.append(who, khit.chip(w.mode === 'submit' || graded ? khit.subLabel(w.sub) : ['รอคะแนน', 'off']));
        card.append(top);
        nodes.push(card);
      });
    });
    return nodes;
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
    var box = el('div', 'stack'), chosen = [];
    var again = !!(w.sub && w.sub.photoCount);
    var pick = el('input', 'file'); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true;
    var drop = el('label', 'drop', 'ถ่ายรูปหรือเลือกรูป'); drop.append(pick);
    var preview = el('div', 'photos'), count = el('h2'), note = el('textarea'); note.rows = 3; note.maxLength = 500;
    var noteField = el('label', 'field'); noteField.append(document.createTextNode('ข้อความถึงครู (ไม่บังคับ)'), note);
    var label = again ? 'ส่งอีกครั้ง' : 'ส่งงาน';
    var send = el('button', 'btn full', label); send.type = 'button';

    // ข้อความผิดพลาดค้างไว้ใต้ปุ่ม ไม่หายเองแบบ toast
    var msg = el('p', 'warn'); msg.hidden = true; msg.setAttribute('role', 'alert');
    function fail(text) { msg.textContent = text; msg.hidden = false; }

    function redraw() {
      send.disabled = !chosen.length;
      count.textContent = (again ? 'รูปใหม่ (แทนรูปเดิม) ' : 'รูปผลงาน ') + '(' + chosen.length + ' จาก ' + MAX + ')';
      var cells = chosen.map(function (data, i) {
        var cell = el('figure'), img = el('img'), del = el('button', 'btn line small', 'เอาออก');
        img.src = 'data:image/jpeg;base64,' + data; img.alt = 'ภาพที่เลือก ' + (i + 1);
        del.type = 'button'; del.onclick = function () { chosen.splice(i, 1); redraw(); };
        cell.append(img, del);
        return cell;
      });
      if (chosen.length < MAX) cells.push(drop);
      preview.replaceChildren.apply(preview, cells);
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
        send.textContent = label;
        if (!r.ok) { send.disabled = false; return fail('ส่งงานไม่สำเร็จ: ' + r.error); }
        khit.toast('ส่งงานแล้ว'); khit.showStudentWork(courseId, w.workId);
      });
    };
    redraw();
    box.append(count, preview, noteField, send, msg, el('p', 'mut', 'ส่งแล้วแก้ได้จนกว่าครูจะให้คะแนน'));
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
      var status = w.sub ? w.sub.status : 'none';
      var nodes = [khit.hero(r.color || '#0F766E', w.title,
        ['คะแนนเต็ม ' + w.maxScore, w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · '), '#works/' + courseId)];
      if (status === 'returned') {
        var backBox = el('div', 'sentback');
        backBox.append(el('b', '', 'ครูส่งกลับให้แก้'), document.createTextNode(w.sub.feedback || ''));
        nodes.push(backBox);
      }
      if (status === 'graded') {
        var res = el('section', 'card');
        var top = el('div', 'line2');
        top.append(el('h2', '', w.sub.score + ' / ' + w.maxScore + ' คะแนน'), khit.chip(khit.subLabel(w.sub)));
        res.append(top);
        if (w.sub.feedback) res.append(el('p', 'note', 'ครู: ' + w.sub.feedback));
        nodes.push(res);
      }
      if (status === 'submitted') nodes.push(khit.chip(khit.subLabel(w.sub)));
      if (w.detail) {
        var what = el('section', 'card');
        what.append(el('h2', '', 'สิ่งที่ต้องส่ง'), el('p', 'note', w.detail));
        nodes.push(what);
      }
      if (w.sub && w.sub.photoCount) nodes.push(el('h2', '', 'รูปที่ส่งไว้'), khit.photos(w.sub));
      if (w.mode === 'manual') { if (status !== 'graded') nodes.push(el('p', 'mut', 'งานนี้ครูให้คะแนนโดยตรง ไม่ต้องส่งภาพ')); }
      else if (status !== 'graded') nodes.push(submitForm(courseId, w));
      $('course').replaceChildren.apply($('course'), nodes);
    });
  };
})();
