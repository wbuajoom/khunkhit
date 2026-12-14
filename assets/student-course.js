// นักเรียนเรียน: เส้นทางวิชาและหน้าบทเรียน
(function () {
  var $ = khit.$, el = khit.el, cache = {};

  function link(cls, text, href) {
    var a = el('a', cls, text); a.href = href; return a;
  }
  function youtubeId(url) {
    var m = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(url);
    return m ? m[1] : '';
  }
  function flat(path) {
    return path.units.reduce(function (all, u) { return all.concat(u.items.map(function (i) { return { unit: u, item: i }; })); }, []);
  }

  function itemHref(courseId, it) {
    return it.kind === 'work' ? '#work/' + courseId + '/' + it.refId : '#lesson/' + courseId + '/' + it.itemId;
  }

  function renderCourse(path, id) {
    var head = el('section', 'card course');
    head.style.borderLeftColor = path.course.color;
    var bar = el('div', 'progress'), fill = el('div');
    fill.style.width = path.percent + '%'; fill.style.background = path.course.color; bar.append(fill);
    head.append(el('h2', '', path.course.title), el('p', 'mut', path.course.teacherName + ' · เรียนแล้ว ' + path.percent + '%'), bar);
    var units = path.units.map(function (u, n) {
      var box = el('section', 'card' + (u.locked ? ' locked' : ''));
      box.append(el('h2', '', 'หน่วย ' + (n + 1) + ': ' + u.title),
        el('p', 'mut', u.due ? 'ส่งภายใน ' + khit.thaiDate(u.due) + (u.late ? ' (เกินกำหนดแล้ว)' : '') : ''),
        el('p', 'mut', u.locked ? 'เปิดเมื่อเรียนหน่วยก่อนหน้าครบ' : !u.count ? 'ยังไม่มีรายการ' : u.done === u.count ? 'เสร็จครบ ' + u.count + ' รายการ' : 'เสร็จ ' + u.done + ' จาก ' + u.count + ' รายการ'));
      u.items.forEach(function (it) {
        var row = link('row item', '', itemHref(id, it)), who = el('div', 'who');
        who.append(el('b', '', it.title), el('p', 'mut', [khit.kinds[it.kind], khit.thaiWhen(it.liveAt), it.maxScore ? it.maxScore + ' คะแนน' : '',
          it.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(it.dueAt) : '', it.required ? '' : 'ไม่บังคับ'].filter(Boolean).join(' · ')));
        var state = it.kind === 'work' ? khit.subLabel(it.sub) : [it.done ? 'เสร็จ' : it.opened ? 'เปิดแล้ว' : 'ยังไม่เปิด', it.done ? 'ok' : it.opened ? 'wait' : 'off'];
        row.append(who, el('span', 'chip ' + state[1], state[0]));
        box.append(row);
      });
      return box;
    });
    if (!units.length) units = [el('p', 'mut', 'ครูยังไม่ได้เผยแพร่บทเรียน')];
    $('course').replaceChildren.apply($('course'), [link('btn line', 'กลับไปวิชาของฉัน', '#'), head, khit.workList(id, path.mine)].concat(units));
  }

  function renderLesson(path, id, itemId) {
    var all = flat(path), at = all.findIndex(function (x) { return x.item.itemId === itemId; });
    var back = link('btn line', 'กลับไปหน้าวิชา', '#course/' + id);
    if (at < 0) return $('course').replaceChildren(back, el('p', 'mut', 'รายการนี้ยังไม่เปิดให้เรียน'));
    var it = all[at].item, box = el('section', 'card lesson');
    box.append(el('p', 'mut', all[at].unit.title + ' · ' + khit.kinds[it.kind]), el('h2', '', it.title));
    var yt = it.url && youtubeId(it.url);
    if (yt) {
      var frame = el('iframe', 'video');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + yt;
      frame.title = it.title; frame.allowFullscreen = true;
      frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      box.append(frame);
    }
    if (it.liveAt) box.append(el('p', '', 'เรียนสด ' + khit.thaiWhen(it.liveAt)));
    if (it.note) box.append(el('p', 'note', it.note));
    if (/^https:\/\//i.test(it.url)) {
      var open = link('btn line', it.kind === 'live' ? 'เข้าห้องเรียนสด' : it.kind === 'video' ? 'เปิดวิดีโอในแท็บใหม่' : 'เปิดเนื้อหา', it.url);
      open.target = '_blank'; open.rel = 'noopener noreferrer';
      box.append(open);
    }
    var tick = el('button', it.done ? 'btn line' : 'btn teal', it.done ? 'ยกเลิกว่าเรียนแล้ว' : 'เรียนจบแล้ว');
    tick.type = 'button';
    tick.onclick = function () {
      tick.disabled = true;
      khit.api('mark', { courseId: id, itemId: itemId, done: !it.done }).then(function (r) {
        if (!r.ok) { tick.disabled = false; return khit.toast(r.error, true); }
        khit.toast('บันทึกแล้ว'); delete cache[id]; khit.showCourse(id, itemId);
      });
    };
    box.append(tick);
    var next = all[at + 1];
    if (next) box.append(link('btn', 'ไปต่อ: ' + next.item.title, itemHref(id, next.item)));
    $('course').replaceChildren(back, box);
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
