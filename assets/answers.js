// ใช้ร่วมกันทั้งครูและนักเรียน: แสดงคำตอบใบงาน ดาวน์โหลดไฟล์แนบ และผลรายข้อของแบบทดสอบ
(function () {
  var el = khit.el;
  khit.blockNames = { essay: 'ตอบเป็นข้อความ', table: 'ตาราง', photo: 'รูปผลงาน', link: 'ลิงก์คลิป', file: 'ไฟล์ PDF/Word',
    mcq: 'ปรนัย', tf: 'ถูก/ผิด', fill: 'เติมคำ', match: 'จับคู่' };

  khit.fileButton = function (sub, blockId, name) {
    var b = el('button', 'btn line small', 'ดาวน์โหลด ' + name);
    b.type = 'button';
    b.onclick = function () {
      b.disabled = true;
      khit.api('file', { subId: sub.subId, blockId: blockId }).then(function (r) {
        b.disabled = false;
        if (!r.ok) return khit.toast(r.error, true);
        var raw = atob(r.data), bytes = new Uint8Array(raw.length);
        for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        var a = el('a');
        a.href = URL.createObjectURL(new Blob([bytes], { type: r.type }));
        a.download = r.name;
        document.body.append(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      });
    };
    return b;
  };

  function table(b, cells) {
    var wrap = el('div', 'tablewrap'), t = el('table'), head = el('tr');
    head.append(el('th', '', ''));
    b.cols.forEach(function (c) { head.append(el('th', '', c)); });
    t.append(head);
    b.rows.forEach(function (r, i) {
      var tr = el('tr'); tr.append(el('td', '', r));
      b.cols.forEach(function (c, j) { tr.append(el('td', 'cell', (cells && cells[i] && cells[i][j]) || '–')); });
      t.append(tr);
    });
    wrap.append(t);
    return wrap;
  }

  // คำตอบที่ส่งแล้ว (อ่านอย่างเดียว) ; ภาพแสดงแยกด้วย khit.photos
  khit.answerView = function (blocks, answers, sub) {
    return blocks.filter(function (b) { return b.type !== 'photo'; }).map(function (b) {
      var box = el('div', 'answer'), v = (answers || {})[b.id];
      box.append(el('b', 'note', b.text));
      if (v === undefined) box.append(el('p', 'mut', 'ไม่มีคำตอบ'));
      else if (b.type === 'essay') box.append(el('p', 'note', v));
      else if (b.type === 'table') box.append(table(b, v));
      else if (b.type === 'link') {
        var a = khit.link('', v, /^https:\/\//i.test(v) ? v : '#');
        a.className = 'link'; a.target = '_blank'; a.rel = 'noopener noreferrer';
        box.append(a);
      } else if (v.name) box.append(khit.fileButton(sub, b.id, v.name));
      return box;
    });
  };

  khit.reviewList = function (review) {
    var box = el('section', 'card list');
    review.forEach(function (r, i) {
      var row = el('div', 'answer'), top = el('div', 'line2');
      top.append(el('b', 'note', (i + 1) + '. ' + r.text), el('span', 'chip ' + (r.got === r.points ? 'ok' : r.got ? 'wait' : 'back'), r.got + ' / ' + r.points));
      row.append(top, el('p', 'note', 'คำตอบ: ' + (r.yours || 'ไม่ได้ตอบ')));
      if (r.got !== r.points) row.append(el('p', 'note key', 'เฉลย: ' + r.correct));
      box.append(row);
    });
    return box;
  };
})();
