// ครู: พิมพ์ใบงาน/แบบทดสอบเปล่า (ไม่มีเฉลย) ให้นักเรียนที่ไม่มีอุปกรณ์ทำบนกระดาษ
(function () {
  var el = khit.el;
  var LETTERS = ['ก', 'ข', 'ค', 'ง', 'จ', 'ฉ'];

  function lines(n) { var b = el('div', 'pl'); for (var i = 0; i < n; i++) b.append(el('div', 'pline')); return b; }

  function blockView(b, n) {
    var box = el('div', 'pq');
    var title = el('p', 'pqt');
    title.append(el('b', '', n + '. '), document.createTextNode(b.text));
    if (b.points) title.append(el('small', '', ' (' + b.points + ' คะแนน)'));
    box.append(title);
    if (b.type === 'essay') box.append(lines(4));
    else if (b.type === 'table') {
      var t = el('table', 'ptable'), head = el('tr');
      head.append(el('th', '', ''));
      b.cols.forEach(function (c) { head.append(el('th', '', c)); });
      t.append(head);
      b.rows.forEach(function (r) {
        var tr = el('tr'); tr.append(el('td', 'rowh', r));
        b.cols.forEach(function () { tr.append(el('td', 'pcell', '')); });
        t.append(tr);
      });
      box.append(t);
    } else if (b.type === 'photo') box.append(el('p', 'mut', 'แนบรูปผลงานของนักเรียนที่นี่ หรือส่งรูปผ่านระบบ'), el('div', 'pframe'));
    else if (b.type === 'link') box.append(el('p', 'mut', 'ลิงก์คลิป: ................................................'));
    else if (b.type === 'file') box.append(el('p', 'mut', 'ส่งไฟล์ผ่านระบบ'));
    else if (b.type === 'mcq') {
      var ol = el('div', 'popts');
      b.options.forEach(function (o, i) { ol.append(el('p', '', '(  ) ' + LETTERS[i] + '. ' + o)); });
      box.append(ol);
    } else if (b.type === 'tf') box.append(el('p', '', '(  ) ถูก     (  ) ผิด'));
    else if (b.type === 'fill') box.append(el('p', '', 'คำตอบ: ..........................................'));
    else if (b.type === 'match') {
      var left = b.pairs.map(function (p) { return p.left; }), right = b.pairs.map(function (p) { return p.right; });
      // สลับฝั่งขวาแบบคงที่ (ย้ายไปข้างหน้าหนึ่งตำแหน่ง) เพื่อไม่ให้เรียงตรงกับเฉลย
      right = right.slice(1).concat(right.slice(0, 1));
      var mt = el('table', 'ptable');
      left.forEach(function (l, i) {
        var tr = el('tr');
        tr.append(el('td', '', '(  ) ' + l), el('td', '', LETTERS[i] + '. ' + right[i]));
        mt.append(tr);
      });
      box.append(el('p', 'mut', 'เขียนตัวอักษรของข้อความฝั่งขวาที่จับคู่ในวงเล็บ'), mt);
    }
    return box;
  }

  // สร้างหน้าพิมพ์ในหน้าปัจจุบัน แล้วสั่ง print ; ปุ่มปิดกลับหน้าเดิม
  khit.printBlank = function (w, courseTitle) {
    var sheet = el('div', 'printsheet');
    var close = el('button', 'btn line noprint', 'กลับ'); close.type = 'button';
    var go = el('button', 'btn noprint', 'พิมพ์ / บันทึก PDF'); go.type = 'button';
    var bar = el('div', 'head noprint'); bar.append(el('h1', '', 'ตัวอย่างก่อนพิมพ์'), close, go);
    var h = el('h1', 'ptitle', w.title);
    var meta = el('p', 'mut', [courseTitle, w.maxScore ? 'คะแนนเต็ม ' + w.maxScore : '', w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · '));
    var who = el('p', 'pwho', 'ชื่อ ................................................   ชั้น ........   เลขที่ ........   เลขประจำตัว ................');
    sheet.append(bar, h, meta, who);
    if (w.detail) sheet.append(el('p', 'note', w.detail));
    (w.blocks || []).forEach(function (b, i) { sheet.append(blockView(b, i + 1)); });
    if (!(w.blocks || []).length) sheet.append(el('p', 'mut', 'ใบงานนี้ไม่มีหัวข้อ'), lines(12));
    var host = khit.$('content');
    document.body.classList.add('printing');
    var hold = document.createDocumentFragment();
    while (host.firstChild) hold.append(host.firstChild);
    host.append(sheet);
    function back() {
      document.body.classList.remove('printing');
      host.replaceChildren(); host.append(hold);
    }
    close.onclick = back;
    go.onclick = function () { window.print(); };
  };
})();
