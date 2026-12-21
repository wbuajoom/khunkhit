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
      if (s === 'graded' || s === 'submitted') sent.push(w); else (w.mode !== 'manual' ? todo : direct).push(w);
    });
    todo.sort(function (a, b) { return (a.dueAt || '9999').localeCompare(b.dueAt || '9999'); });
    [['ต้องทำ', todo], ['ส่งแล้ว', sent], ['ครูให้คะแนนโดยตรง', direct]].forEach(function (group) {
      if (!group[1].length) return;
      nodes.push(el('h2', '', group[0]));
      group[1].forEach(function (w) {
        var card = link('card', '', '#work/' + courseId + '/' + w.workId), top = el('div', 'line2'), who = el('div');
        var graded = w.sub && w.sub.status === 'graded';
        who.append(el('b', '', w.title), el('p', 'mut', graded ? w.sub.score + ' จาก ' + w.maxScore + ' คะแนน'
          : [w.quiz ? 'แบบทดสอบ ' + w.quiz.count + ' ข้อ' : '', w.maxScore + ' คะแนน', w.counted === false ? 'ไม่นับคะแนน' : '', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · ')));
        top.append(who, khit.chip(w.mode !== 'manual' || graded ? khit.subLabel(w.sub) : ['รอคะแนน', 'off']));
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

  // ร่างคำตอบเก็บในเครื่อง (ไฟล์และภาพเก็บไม่ได้ ต้องเลือกใหม่)
  function draft(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
    return null;
  }

  // ช่องกรอกของใบงานตามหัวข้อ คืน {nodes, answers(), files}
  function sheetInputs(w, key, fail, changed) {
    var saved = draft(key) || w.answers || {}, readers = [], files = {}, nodes = [];
    function keep() { var a = read(); draft(key, a); changed(); }
    function read() { var a = {}; readers.forEach(function (r) { a[r[0]] = r[1](); }); return a; }
    w.blocks.forEach(function (b, n) {
      if (b.type === 'photo') return;
      var box = el('section', 'card'), v = saved[b.id];
      box.append(el('b', 'note', (n + 1) + '. ' + b.text));
      if (b.type === 'essay' || b.type === 'link') {
        var i = el(b.type === 'essay' ? 'textarea' : 'input');
        if (b.type === 'essay') { i.rows = 5; i.maxLength = 5000; } else { i.maxLength = 500; i.placeholder = 'https://'; }
        i.value = typeof v === 'string' ? v : ''; i.oninput = keep;
        var l = el('label', 'field'); l.append(document.createTextNode(b.type === 'essay' ? 'คำตอบ' : 'ลิงก์ YouTube หรือ Google Drive (เปิดสิทธิ์ให้ครูดูได้)'), i);
        box.append(l);
        readers.push([b.id, function () { return i.value; }]);
      } else if (b.type === 'table') {
        var wrap = el('div', 'tablewrap'), t = el('table', 'fillin'), head = el('tr'), cells = [];
        head.append(el('th', '', ''));
        b.cols.forEach(function (c) { head.append(el('th', '', c)); });
        t.append(head);
        b.rows.forEach(function (r, i) {
          var tr = el('tr'); tr.append(el('td', '', r)); cells.push([]);
          b.cols.forEach(function (c, j) {
            var x = el('input'), td = el('td'); x.maxLength = 300; x.value = (v && v[i] && v[i][j]) || ''; x.oninput = keep;
            x.setAttribute('aria-label', r + ' ' + c);
            cells[i].push(x); td.append(x); tr.append(td);
          });
          t.append(tr);
        });
        wrap.append(t); box.append(wrap);
        readers.push([b.id, function () { return cells.map(function (row) { return row.map(function (x) { return x.value; }); }); }]);
      } else if (b.type === 'file') {
        var old = w.answers && w.answers[b.id];
        var pick = el('input'); pick.type = 'file'; pick.accept = '.pdf,.docx';
        pick.setAttribute('aria-label', 'แนบไฟล์ หัวข้อ ' + (n + 1));
        if (old) box.append(el('p', 'mut', 'แนบแล้ว: ' + old.name + ' (เลือกใหม่ถ้าต้องการแทน)'));
        box.append(pick, el('p', 'mut', 'PDF หรือ Word (.docx) ไม่เกิน 5 MB'));
        pick.onchange = function () {
          var file = pick.files[0];
          delete files[b.id];
          if (!file) return changed();
          if (file.size > 5000000 || !/\.(pdf|docx)$/i.test(file.name)) { pick.value = ''; fail('แนบได้เฉพาะ PDF หรือ Word (.docx) ไม่เกิน 5 MB'); return changed(); }
          var reader = new FileReader();
          reader.onload = function () { files[b.id] = { name: file.name, data: String(reader.result).split(',')[1] }; changed(); };
          reader.onerror = function () { fail('อ่านไฟล์ไม่สำเร็จ ลองเลือกใหม่'); };
          reader.readAsDataURL(file);
        };
      }
      nodes.push(box);
    });
    return { nodes: nodes, answers: read, files: files };
  }

  // ขอเลื่อนกำหนดส่ง: นักเรียนขอเอง ครูเป็นคนตอบ
  function extensionCard(courseId, w, again) {
    if (!w.dueAt) return null;
    var box = el('section', 'card'), x = w.ext;
    box.append(el('h2', '', 'ขอเลื่อนกำหนดส่ง'));
    if (x && x.status === 'pending') {
      box.append(el('p', 'note', 'ขอเลื่อนเป็น ' + khit.thaiDate(x.newDue) + ' รอครูตอบ'), khit.chip(['รอครูตอบ', 'wait']));
      return box;
    }
    if (x && x.status === 'approved') box.append(khit.chip(['ครูอนุมัติให้เลื่อนแล้ว', 'ok']));
    if (x && x.status === 'rejected') box.append(khit.chip(['ครั้งก่อนครูไม่อนุมัติ', 'back']));
    var f = el('form', 'stack'), why = el('textarea'), ms = Date.parse(w.dueAt.slice(0, 10)) + 3 * 86400000;
    var day = khit.datePicker('ขอเลื่อนเป็นวันที่', new Date(ms).toISOString().slice(0, 10));
    why.rows = 2; why.maxLength = 200; why.required = true; why.placeholder = 'เหตุผลสั้น ๆ ไม่ต้องบอกเรื่องส่วนตัว';
    var lab = el('label', 'field', 'เหตุผล'); lab.append(why);
    var go = el('button', 'btn line', 'ส่งคำขอ'); go.type = 'submit';
    f.append(day.box, lab, go);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      go.disabled = true;
      khit.api('requestExtension', { courseId: courseId, workId: w.workId, newDue: day.value(), reason: why.value }).then(function (r) {
        go.disabled = false;
        if (!r.ok) return khit.toast(r.error, true);
        khit.toast('ส่งคำขอแล้ว รอครูตอบ');
        again();
      });
    };
    box.append(f);
    return box;
  }

  khit.extensionCard = extensionCard;

  // ส่งงานที่ค้างสำเร็จขณะเปิดหน้างานนั้นอยู่ ให้โหลดหน้าใหม่ให้เห็นสถานะล่าสุด
  window.addEventListener('khit-pending-sent', function (e) {
    var m = location.hash.slice(1).split('/');
    if (m[0] === 'work' && m[2] === e.detail) khit.showStudentWork(m[1], m[2]);
  });

  function submitForm(courseId, w) {
    var box = el('div', 'stack'), chosen = [];
    var blocks = w.blocks || [];
    var wantPhotos = !blocks.length || blocks.some(function (b) { return b.type === 'photo'; });
    var again = !!(w.sub && w.sub.hasContent);
    var key = 'khit_draft_' + (khit.user ? khit.user.email + '_' : '') + w.workId;
    var pick = el('input', 'file'); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true;
    var drop = el('label', 'drop', 'ถ่ายรูปหรือเลือกรูป'); drop.append(pick);
    var preview = el('div', 'photos'), count = el('h2'), note = el('textarea'); note.rows = 3; note.maxLength = 500;
    var noteField = el('label', 'field'); noteField.append(document.createTextNode('ข้อความถึงครู (ไม่บังคับ)'), note);
    var label = again ? 'ส่งอีกครั้ง' : 'ส่งงาน';
    var send = el('button', 'btn full', label); send.type = 'button';

    // ข้อความผิดพลาดค้างไว้ใต้ปุ่ม ไม่หายเองแบบ toast
    var msg = el('p', 'warn'); msg.hidden = true; msg.setAttribute('role', 'alert');
    function fail(text) { msg.textContent = text; msg.hidden = false; }
    function heldCard() {
      var held = el('section', 'card held'), retry = el('button', 'btn line small', 'ลองส่งตอนนี้'); retry.type = 'button';
      held.append(el('h2', '', 'มีงานที่รอส่งอยู่ในเครื่อง'), el('p', 'note', 'ส่งไม่สำเร็จเพราะอินเทอร์เน็ต ระบบจะส่งให้เองเมื่อออนไลน์ ไม่ต้องกรอกใหม่'), retry);
      retry.onclick = function () { retry.disabled = true; khit.pending.flush().then(function () { khit.showStudentWork(courseId, w.workId, khit.workHost); }); };
      return held;
    }
    var sheet = blocks.length ? sheetInputs(w, key, fail, function () { msg.hidden = true; }) : null;

    function redraw() {
      send.disabled = wantPhotos && !chosen.length;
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
      var body = { courseId: courseId, workId: w.workId, photos: chosen, note: note.value };
      if (sheet) { body.answers = sheet.answers(); body.files = sheet.files; }
      khit.api('submit', body).then(function (r) {
        send.textContent = label;
        if (!r.ok && r.offline && khit.pending && khit.pending.save(w.title, body)) {
          // เน็ตหลุด: เก็บงานไว้ในเครื่อง ส่งให้เองเมื่อกลับมาออนไลน์
          khit.toast('เก็บงานไว้ในเครื่องแล้ว จะส่งให้อัตโนมัติเมื่อมีอินเทอร์เน็ต');
          send.disabled = false;
          if (!box.querySelector('.held')) box.prepend(heldCard());
          return;
        }
        if (!r.ok) { send.disabled = false; return fail('ส่งงานไม่สำเร็จ: ' + r.error); }
        if (khit.pending) khit.pending.clear(w.workId);
        draft(key, null);
        khit.toast('ส่งงานแล้ว'); window.dispatchEvent(new CustomEvent('khit-work-changed')); khit.showStudentWork(courseId, w.workId, khit.workHost);
      });
    };
    redraw();
    if (sheet) sheet.nodes.forEach(function (n) { box.append(n); });
    if (wantPhotos) {
      var photoBlock = blocks.filter(function (b) { return b.type === 'photo'; })[0];
      if (photoBlock) box.append(el('b', 'note', photoBlock.text));
      box.append(count, preview);
    }
    if (khit.pending && khit.pending.has(w.workId)) box.prepend(heldCard());
    box.append(noteField, send, msg, el('p', 'mut', 'ส่งแล้วแก้ได้จนกว่าครูจะให้คะแนน'));
    return box;
  }

  // host: ใส่กล่องมาเมื่อเปิดในห้องสมุด (ไม่เปลี่ยนหน้า) ; ไม่ใส่คือหน้างานเต็มเหมือนเดิม
  khit.workHost = null;
  khit.workHero = function (color, title, sub, back) {
    if (!khit.workHost) return khit.hero(color, title, sub, back);
    var box = el('div', 'stack'); box.append(el('h2', '', title)); if (sub) box.append(el('p', 'mut', sub));
    return box;
  };
  khit.showStudentWork = function (courseId, workId, host) {
    khit.workHost = host || null;
    var out = function () { return khit.workHost || $('course'); };
    var want = location.hash, mine = khit.workHost;
    var back = host ? el('span') : link('btn line', 'กลับไปหน้าวิชา', '#course/' + courseId);
    out().replaceChildren(el('div', 'sk'));
    khit.api('myWorks', { courseId: courseId, workId: workId }).then(function (r) {
      if (location.hash !== want || (mine && !mine.isConnected)) return;
      khit.workHost = mine;
      var w = r.ok && r.works.filter(function (x) { return x.workId === workId; })[0];
      if (!w) return out().replaceChildren(back, el('p', 'mut', r.ok ? 'ไม่พบงานนี้' : r.error));
      if (w.mode === 'quiz') return khit.showQuiz(courseId, w, r.color);
      var status = w.sub ? w.sub.status : 'none';
      var nodes = [khit.workHero(r.color || '#0F766E', w.title,
        ['คะแนนเต็ม ' + w.maxScore, w.counted === false ? 'ไม่นับคะแนน' : '', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · '), '#works/' + courseId)];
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
      var blocks = w.blocks || [];
      // ตรวจแล้ว: แสดงคำตอบแบบอ่านอย่างเดียว ; ยังแก้ได้: คำตอบเดิมอยู่ในช่องกรอกแล้ว
      if (status === 'graded' && blocks.length) {
        var shown = el('section', 'card');
        khit.answerView(blocks, w.answers, w.sub).forEach(function (n) { shown.append(n); });
        if (shown.children.length) nodes.push(shown);
      }
      if (w.sub && w.sub.photoCount) nodes.push(el('h2', '', 'รูปที่ส่งไว้'), khit.photos(w.sub));
      if (w.mode === 'manual') { if (status !== 'graded') nodes.push(el('p', 'mut', 'งานนี้ครูให้คะแนนโดยตรง ไม่ต้องส่งในระบบ')); }
      else if (status !== 'graded') {
        var ask = extensionCard(courseId, w, function () { khit.showStudentWork(courseId, w.workId, khit.workHost); });
        if (ask) nodes.push(ask);
        nodes.push(submitForm(courseId, w));
      }
      if (w.chat && khit.chatCard) nodes.push(khit.chatCard({ me: 'student', heading: 'ข้อความถึงครู', hint: 'ถามครูเรื่องงานนี้ (ไม่เกิน 500 ตัวอักษร)',
        load: function () { return khit.api('myMessages', { courseId: courseId, workId: w.workId }); },
        send: function (t) { return khit.api('askTeacher', { courseId: courseId, workId: w.workId, text: t }); } }));
      out().replaceChildren.apply(out(), nodes);
    });
  };
})();
