// ครู: ตัวแก้คำถามของแบบทดสอบ และหัวข้อของใบงาน คืน {node, value()}
(function () {
  var el = khit.el;
  var TYPES = { quiz: ['mcq', 'tf', 'fill', 'match'], submit: ['essay', 'table', 'photo', 'link', 'file'] };

  function field(label, input) {
    var l = el('label', 'field');
    l.append(document.createTextNode(label), input);
    return l;
  }
  function area(value, rows, max) {
    var t = el('textarea'); t.rows = rows; t.maxLength = max; t.value = value || '';
    return t;
  }
  function input(value, max) {
    var i = el('input'); i.value = value === undefined ? '' : value; i.maxLength = max;
    return i;
  }
  function select(options, value) {
    var s = el('select');
    options.forEach(function (o) { var n = el('option', '', o[1]); n.value = o[0]; s.append(n); });
    s.value = value;
    return s;
  }
  function lines(t) { return t.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }

  // ส่วนเฉพาะของแต่ละชนิด คืนฟังก์ชันอ่านค่า
  function body(type, q, card) {
    if (type === 'mcq') {
      var opts = [0, 1, 2, 3].map(function (i) { return input((q.options || [])[i], 300); });
      (q.options || []).slice(4).forEach(function (o) { opts.push(input(o, 300)); });
      var right = select(opts.map(function (o, i) { return [String(i), 'ตัวเลือก ' + (i + 1)]; }), q.correct === undefined ? '0' : String(q.correct));
      var grid = el('div', 'formrow');
      opts.forEach(function (o, i) { grid.append(field('ตัวเลือก ' + (i + 1), o)); });
      card.append(grid, field('ข้อที่ถูก', right));
      return function () {
        // ตัดช่องว่างทิ้ง แล้วเลื่อนเลขข้อที่ถูกตาม
        var list = [], correct = '';
        opts.forEach(function (o, i) { if (!o.value.trim()) return; if (String(i) === right.value) correct = list.length; list.push(o.value); });
        return { options: list, correct: correct };
      };
    }
    if (type === 'tf') {
      var tf = select([['1', 'ถูก'], ['0', 'ผิด']], q.correct === false ? '0' : '1');
      card.append(field('เฉลย', tf));
      return function () { return { correct: tf.value === '1' }; };
    }
    if (type === 'fill') {
      var ans = area((q.answers || []).join('\n'), 2, 1000);
      card.append(field('คำตอบที่ถูก (บรรทัดละ 1 คำ ถ้ายอมรับหลายแบบ)', ans));
      return function () { return { answers: lines(ans) }; };
    }
    if (type === 'match') {
      var pairs = area((q.pairs || []).map(function (p) { return p.left + ' = ' + p.right; }).join('\n'), 4, 3000);
      card.append(field('คู่ที่ถูก (บรรทัดละคู่ เช่น ทัพพี = ตักแกง)', pairs));
      return function () {
        return { pairs: lines(pairs).map(function (l) { var at = l.indexOf('='); return at < 0 ? { left: l, right: '' } : { left: l.slice(0, at).trim(), right: l.slice(at + 1).trim() }; }) };
      };
    }
    if (type === 'table') {
      var cols = area((q.cols || []).join('\n'), 3, 700), rows = area((q.rows || []).join('\n'), 4, 2100);
      var two = el('div', 'formrow');
      two.append(field('หัวคอลัมน์ (บรรทัดละช่อง)', cols), field('ชื่อแถว (บรรทัดละแถว)', rows));
      card.append(two);
      return function () { return { cols: lines(cols), rows: lines(rows) }; };
    }
    return function () { return {}; };
  }

  khit.blockEditor = function (kind, blocks, locked) {
    var node = el('div', 'stack wide'), list = el('div', 'stack'), items = [];
    var quiz = kind === 'quiz', total = el('p', 'mut');
    function renumber() {
      items.forEach(function (it, i) { it.title.textContent = (quiz ? 'ข้อ ' : 'หัวข้อ ') + (i + 1) + ': ' + khit.blockNames[it.type]; });
      if (quiz) total.textContent = items.length + ' ข้อ คะแนนเต็ม ' + Math.round(items.reduce(function (n, it) { return n + (Number(it.points.value) || 0); }, 0) * 100) / 100;
    }
    function add(q) {
      var card = el('div', 'qcard'), top = el('div', 'line2'), title = el('b');
      var text = area(q.text, quiz ? 2 : 3, quiz ? 1000 : 2000);
      var points = input(q.points === undefined ? 1 : q.points, 6); points.inputMode = 'decimal'; points.oninput = renumber;
      var item = { type: q.type, id: q.id || '', title: title, points: points };
      var del = el('button', 'btn line small', 'เอาออก'); del.type = 'button';
      del.onclick = function () { items.splice(items.indexOf(item), 1); card.remove(); renumber(); };
      top.append(title, del);
      card.append(top, field(quiz ? 'คำถาม' : 'คำสั่งหรือคำถาม', text));
      var read = body(q.type, q, card);
      if (quiz) { var p = field('คะแนนข้อนี้', points); p.classList.add('num'); card.append(p); }
      item.value = function () {
        var out = Object.assign({ id: item.id, type: item.type, text: text.value }, read());
        if (quiz) out.points = points.value.trim();
        return out;
      };
      items.push(item); list.append(card);
    }
    (blocks || []).forEach(add);
    var adds = el('div', 'pills');
    TYPES[kind].forEach(function (type) {
      var b = el('button', 'btn tonal small', 'เพิ่ม' + khit.blockNames[type]); b.type = 'button';
      b.onclick = function () { add({ type: type }); renumber(); list.lastChild.querySelector('textarea').focus(); };
      adds.append(b);
    });
    node.append(el('h2', '', quiz ? 'คำถาม' : 'หัวข้อในใบงาน'));
    if (locked) node.append(el('p', 'warn', 'มีนักเรียนทำแล้ว จึงแก้' + (quiz ? 'คำถาม' : 'หัวข้อ') + 'ไม่ได้'));
    else if (!quiz) node.append(el('p', 'mut', 'ไม่เพิ่มหัวข้อ = นักเรียนส่งภาพอย่างเดียว'));
    node.append(list);
    if (!locked) node.append(adds);
    if (quiz) node.append(total);
    if (locked) list.querySelectorAll('input,textarea,select,button').forEach(function (n) { n.disabled = true; });
    renumber();
    return { node: node, value: function () { return items.map(function (it) { return it.value(); }); } };
  };
})();
