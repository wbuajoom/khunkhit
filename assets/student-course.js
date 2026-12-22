// นักเรียนเรียน: เส้นทางวิชาและหน้าบทเรียน
(function () {
  var $ = khit.$, el = khit.el, cache = {};

  var link = khit.link;
  function youtubeId(url) {
    var m = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(url);
    return m ? m[1] : '';
  }
  function flat(path) {
    return path.units.reduce(function (all, u) { return all.concat(u.items.map(function (i) { return { unit: u, item: i }; })); }, []);
  }

  function renderCourse(path, id) {
    var now = khit.currentUnit(path);
    var nodes = [khit.hero(path.course.color, path.course.title, path.course.teacherName + ' · เรียนแล้ว ' + path.percent + '%')];
    var side = [];
    (path.news || []).forEach(function (a) { side.push(khit.newsCard(a, 'ประกาศในวิชา')); });
    if (path.course.closed) side.push(el('p', 'warn', 'วิชานี้ปิดแล้ว เปิดดูได้ แต่ส่งงานไม่ได้ (ถ้าติด ร ติดต่อครู)'));
    var info = link('heroinfo', 'ข้อมูลรายวิชา', '#info/' + id); nodes[0].classList.add('hasinfo'); nodes[0].append(info);
    var waiting = path.units.some(function (u) { return u.items.some(khit.isWaiting); });
    if (path.complete) {
      var all = el('section', 'card ' + (waiting ? 'pendingcheck' : 'done'));
      all.append(waiting ? khit.hourglass('big') : khit.tick('big'), el('b', '', waiting ? 'ส่งครบแล้ว รอครูตรวจ' : 'เรียนครบแล้ว'));
      side.push(all);
    }
    var line = el('div', 'timeline');
    path.units.forEach(function (u, n) {
      var waits = u.complete && u.items.some(khit.isWaiting);
      var box = el('details', 'tl-unit' + (waits ? ' checking' : u.complete ? ' passed' : '') + (u.locked ? ' locked' : '')), top = el('summary', 'unit'), who = el('div', 'who');
      var current = !!now && now.unit === u;
      box.open = current;
      var meta = u.locked ? 'เปิดเมื่อเรียนหน่วยก่อนหน้าครบ' : !u.count ? 'ยังไม่มีรายการ'
        : waits ? 'ส่งครบแล้ว รอครูตรวจ' : u.done === u.count ? 'เสร็จครบ ' + u.count + ' รายการ' : 'เสร็จ ' + u.done + ' จาก ' + u.count + ' รายการ';
      if (u.due && !u.complete) meta += ' · ส่งภายใน ' + khit.thaiDate(u.due) + (u.late ? ' (เกินกำหนดแล้ว)' : '');
      who.append(el('b', '', u.title), el('p', 'mut', meta));
      top.append(waits ? khit.hourglass() : u.complete ? khit.tick() : el('span', 'num ' + (current ? 'now' : ''), String(n + 1)), who);
      box.append(top);
      var list = el('div', 'list');
      u.items.forEach(function (it) {
        var row = khit.itemRow(id, it);
        row.classList.add('tl-item');
        row.prepend(khit.isWaiting(it) ? khit.hourglass('mini') : it.done ? khit.tick('mini') : el('span', 'dot'));
        list.append(row);
      });
      box.append(list);
      line.append(box);
    });
    // จอกว้าง: บทเรียนอยู่ซ้าย ประกาศและข้อมูลประกอบอยู่ขวา ; มือถือเรียงประกาศก่อนบทเรียนเหมือนเดิม
    var grid = el('div', 'coursegrid'), notes = el('div', 'stack side'), main = el('div', 'stack main');
    notes.append.apply(notes, side);
    if (!path.units.length) main.append(el('p', 'mut', 'ครูยังไม่ได้เผยแพร่บทเรียน'));
    else if (!khit.library) main.append(line);
    else {
      // สลับมุมมองห้องสมุด/รายการ ; จำตัวเลือกไว้ในเครื่อง ; รายการเดิมเป็นทางสำรองเสมอ
      var seg = el('div', 'libseg'), holder = el('div', 'stack'), btn = el('button', 'libswitch');
      btn.type = 'button'; btn.setAttribute('role', 'switch'); btn.append(el('span', '', 'มุมมองห้องสมุด'), el('span', 'libsw-track'));
      seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'มุมมองบทเรียน');
      var paint = function (mode) {
        khit.setLibraryMode(mode);
        btn.setAttribute('aria-checked', String(mode === 'library'));
        holder.replaceChildren(mode === 'library' ? khit.library.render(path, id) : line);
      };
      btn.onclick = function () { paint(btn.getAttribute('aria-checked') === 'true' ? 'list' : 'library'); };
      seg.append(btn);
      main.append(seg, holder);
      paint(khit.libraryMode());
    }
    grid.append(notes, main);
    // ห้องสมุดบนจอคอมวางการ์ดวิชาไว้คอลัมน์ขวาพร้อมกับอย่างอื่น จึงให้การ์ดอยู่ในกริดเดียวกัน
    if (khit.library && path.units.length) grid.prepend(nodes.shift());
    nodes.push(grid);
    $('course').replaceChildren.apply($('course'), nodes);
  }

  // เนื้อหาของรายการหนึ่ง (วิดีโอ ชื่อ ข้อความครู ลิงก์) ใช้ทั้งหน้าบทเรียนและห้องสมุด
  function lessonCore(it) {
    var nodes = [];
    var yt = it.url && youtubeId(it.url);
    if (yt) {
      var frame = el('iframe', 'video');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + yt;
      frame.title = it.title; frame.allowFullscreen = true;
      frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      nodes.push(frame);
    }
    nodes.push(el('h2', '', it.title), el('p', 'mut', [khit.kinds[it.kind], khit.thaiWhen(it.liveAt), it.required ? '' : 'ไม่บังคับ'].filter(Boolean).join(' · ')));
    if (it.note) {
      var note = el('section', 'card');
      note.append(el('h2', '', it.kind === 'note' ? 'ข้อความจากครู' : it.kind === 'live' ? 'ช่องทางและรายละเอียด' : 'คำแนะนำจากครู'), el('p', 'note', it.note));
      nodes.push(note);
    }
    if (/^https:\/\//i.test(it.url)) {
      var open = link('btn line', it.kind === 'live' ? 'เปิดช่องทางนัดหมาย' : it.kind === 'video' ? 'เปิดวิดีโอในแท็บใหม่' : 'เปิดเนื้อหา', it.url);
      open.target = '_blank'; open.rel = 'noopener noreferrer';
      nodes.push(open);
    }
    return nodes;
  }
  khit.lessonCore = lessonCore;
  khit.dropPathCache = function (id) { delete cache[id]; };

  function renderLesson(path, id, itemId) {
    var all = flat(path), at = all.findIndex(function (x) { return x.item.itemId === itemId; });
    if (at < 0) return $('course').replaceChildren(link('btn line', 'กลับไปหน้าวิชา', '#course/' + id), el('p', 'mut', 'รายการนี้ยังไม่เปิดให้เรียน'));
    var unit = all[at].unit, it = all[at].item, box = el('div', 'stack lesson');
    box.append(khit.hero(path.course.color, 'หน่วย ' + (path.units.indexOf(unit) + 1) + ': ' + unit.title, path.course.title, '#course/' + id));
    box.append.apply(box, lessonCore(it));
    // ไม่ต้องติ๊กเอง: เปิดหน้านี้แล้วนับว่าเรียน ; ปุ่มไปต่อเติมทีหลังโดยไม่วาดหน้าใหม่ วิดีโอจึงไม่เริ่มใหม่
    var foot = el('div', 'stack');
    function drawFoot(p, saved) {
      var list = flat(p), next = list[list.findIndex(function (x) { return x.item.itemId === itemId; }) + 1];
      var nodes = saved ? [khit.chip(['บันทึกว่าเรียนแล้ว', 'ok'])] : [];
      if (next) nodes.push(link('btn', 'ไปต่อ: ' + next.item.title, khit.itemHref(id, next.item)));
      foot.replaceChildren.apply(foot, nodes);
    }
    drawFoot(path, it.done);
    box.append(foot);
    $('course').replaceChildren(box);
    if (it.done) return;
    var want = location.hash;
    khit.api('mark', { courseId: id, itemId: itemId }).then(function (r) {
      if (!r.ok) return khit.toast(r.error, true);
      // โหลดใหม่ เพราะการเปิดครั้งนี้อาจปลดล็อกหน่วยถัดไป
      delete cache[id];
      khit.api('myPath', { courseId: id }).then(function (p) {
        if (!p.ok) return;
        cache[id] = p;
        if (location.hash === want) drawFoot(p, true);
      });
    });
  }

  khit.showCourse = function (id, itemId) {
    var draw = function (p) { if (itemId) renderLesson(p, id, itemId); else renderCourse(p, id); };
    var want = location.hash;
    if (itemId && cache[id]) return draw(cache[id]);
    $('course').replaceChildren(el('div', 'sk'));
    khit.api('myPath', { courseId: id }).then(function (r) {
      if (location.hash !== want) return;
      if (!r.ok) return $('course').replaceChildren(link('btn line', 'กลับไปวิชาของฉัน', '#'), el('p', 'mut', r.error));
      cache[id] = r; draw(r);
    });
  };
})();
