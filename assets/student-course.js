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
    path.units.forEach(function (u, n) {
      var box = el('details', 'card' + (u.locked ? ' locked' : '')), top = el('summary', 'unit'), who = el('div', 'who');
      var current = !!now && now.unit === u;
      box.open = current;
      var meta = u.locked ? 'เปิดเมื่อเรียนหน่วยก่อนหน้าครบ' : !u.count ? 'ยังไม่มีรายการ'
        : u.done === u.count ? 'เสร็จครบ ' + u.count + ' รายการ' : 'เสร็จ ' + u.done + ' จาก ' + u.count + ' รายการ';
      if (u.due && !u.complete) meta += ' · ส่งภายใน ' + khit.thaiDate(u.due) + (u.late ? ' (เกินกำหนดแล้ว)' : '');
      who.append(el('b', '', u.title), el('p', 'mut', meta));
      top.append(el('span', 'num ' + (u.complete ? 'done' : current ? 'now' : ''), String(n + 1)), who);
      box.append(top);
      var list = el('div', 'list');
      u.items.forEach(function (it) { list.append(khit.itemRow(id, it)); });
      box.append(list);
      nodes.push(box);
    });
    if (!path.units.length) nodes.push(el('p', 'mut', 'ครูยังไม่ได้เผยแพร่บทเรียน'));
    $('course').replaceChildren.apply($('course'), nodes);
  }

  function renderLesson(path, id, itemId) {
    var all = flat(path), at = all.findIndex(function (x) { return x.item.itemId === itemId; });
    if (at < 0) return $('course').replaceChildren(link('btn line', 'กลับไปหน้าวิชา', '#course/' + id), el('p', 'mut', 'รายการนี้ยังไม่เปิดให้เรียน'));
    var unit = all[at].unit, it = all[at].item, box = el('div', 'stack lesson');
    box.append(khit.hero(path.course.color, 'หน่วย ' + (path.units.indexOf(unit) + 1) + ': ' + unit.title, path.course.title, '#course/' + id));
    var yt = it.url && youtubeId(it.url);
    if (yt) {
      var frame = el('iframe', 'video');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + yt;
      frame.title = it.title; frame.allowFullscreen = true;
      frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      box.append(frame);
    }
    box.append(el('h2', '', it.title), el('p', 'mut', [khit.kinds[it.kind], khit.thaiWhen(it.liveAt), it.required ? '' : 'ไม่บังคับ'].filter(Boolean).join(' · ')));
    if (it.note) {
      var note = el('section', 'card');
      note.append(el('h2', '', it.kind === 'note' ? 'ข้อความจากครู' : 'คำแนะนำจากครู'), el('p', 'note', it.note));
      box.append(note);
    }
    if (/^https:\/\//i.test(it.url)) {
      var open = link('btn line', it.kind === 'live' ? 'เข้าห้องเรียนสด' : it.kind === 'video' ? 'เปิดวิดีโอในแท็บใหม่' : 'เปิดเนื้อหา', it.url);
      open.target = '_blank'; open.rel = 'noopener noreferrer';
      box.append(open);
    }
    var tick = el('label', 'card tick'), input = el('input');
    input.type = 'checkbox'; input.checked = !!it.done;
    tick.append(input, document.createTextNode('เรียนจบแล้ว'));
    input.onchange = function () {
      input.disabled = true;
      khit.api('mark', { courseId: id, itemId: itemId, done: input.checked }).then(function (r) {
        input.disabled = false;
        if (!r.ok) { input.checked = !input.checked; return khit.toast(r.error, true); }
        khit.toast('บันทึกแล้ว'); delete cache[id]; khit.showCourse(id, itemId);
      });
    };
    box.append(tick);
    var next = all[at + 1];
    if (next) box.append(link('btn', 'ไปต่อ: ' + next.item.title, khit.itemHref(id, next.item)));
    $('course').replaceChildren(box);
    if (!it.opened) { it.opened = true; khit.api('mark', { courseId: id, itemId: itemId }); }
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
