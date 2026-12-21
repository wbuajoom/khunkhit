// นักเรียน: แบบทดสอบ (หน้าก่อนเริ่ม หน้าทำข้อสอบที่ล็อกการออก และผล)
(function () {
  var $ = khit.$, el = khit.el, link = khit.link;
  var active = null; // การทำที่กำลังเปิดอยู่

  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
    return null;
  }
  function show(nodes) { var h = khit.workHost || $('course'); h.replaceChildren.apply(h, nodes); }
  function who() { return khit.user ? khit.user.name + ' · ' + khit.user.email.split('@')[0] : ''; }

  function leaveRule(q) {
    return q.leave === 'strict' ? 'ออกจากหน้านี้แม้ครั้งเดียว ระบบส่งคำตอบให้ทันที'
      : q.leave === 'warn' ? 'การออกจากหน้านี้ถูกบันทึกให้ครูเห็นทุกครั้ง'
        : 'ออกจากหน้านี้ครบ ' + q.maxLeaves + ' ครั้ง ระบบส่งคำตอบให้ทันที และครูเห็นประวัติ';
  }

  function result(courseId, w, color, r) {
    var head = khit.workHero(color, w.title, w.counted === false ? 'แบบทดสอบ · ไม่นับคะแนน' : 'แบบทดสอบ', '#works/' + courseId), box = el('section', 'card');
    box.append(el('h2', '', r.score + ' / ' + r.maxScore + ' คะแนน'), khit.chip(['ส่งแล้ว', 'ok']));
    var why = { leave: 'ระบบส่งคำตอบให้ เพราะออกจากหน้าข้อสอบ', time: 'หมดเวลา ระบบส่งคำตอบให้', teacher: 'ครูส่งคำตอบให้' }[r.reason];
    if (why) box.append(el('p', 'warn', why));
    if (!r.review) box.append(el('p', 'mut', 'ยังไม่แสดงเฉลย จนกว่าครูจะเปิดให้ดู'));
    var nodes = [head, box];
    if (r.review) nodes.push(el('h2', '', 'เฉลยรายข้อ'), khit.reviewList(r.review));
    show(nodes);
  }

  function intro(courseId, w, color) {
    var q = w.quiz, doing = w.sub && w.sub.status === 'doing';
    var head = khit.workHero(color, w.title, [q.count + ' ข้อ', w.maxScore + ' คะแนน', w.counted === false ? 'ไม่นับคะแนน' : '', q.minutes ? q.minutes + ' นาที' : 'ไม่จับเวลา',
      w.dueAt ? 'ส่งภายใน ' + khit.thaiWhen(w.dueAt) : ''].filter(Boolean).join(' · '), '#works/' + courseId);
    var rules = el('section', 'card');
    rules.append(el('h2', '', 'ก่อนเริ่มทำ'));
    if (w.detail) rules.append(el('p', 'note', w.detail));
    var ul = el('ul', 'rules');
    ['ทำได้ครั้งเดียว ส่งแล้วแก้คำตอบไม่ได้', leaveRule(q), q.minutes ? 'เวลาเดินต่อแม้ปิดหน้า หมดเวลาระบบส่งให้เอง' : '', 'คำตอบถูกบันทึกไว้ระหว่างทำ']
      .filter(Boolean).forEach(function (t) { ul.append(el('li', '', t)); });
    rules.append(ul);
    var lock = el('details', 'card');
    lock.append(el('summary', 'text', 'ล็อกเครื่องก่อนทำ กันกดออกโดยไม่ตั้งใจ'),
      el('p', 'note', 'iPhone/iPad: ไปที่ ตั้งค่า > การช่วยการเข้าถึง > การเข้าถึงตามคำแนะนำ เปิดไว้ แล้วกลับมาหน้านี้และกดปุ่มด้านข้าง 3 ครั้ง'),
      el('p', 'note', 'Android: ไปที่ ตั้งค่า > ความปลอดภัย > ปักหมุดแอป เปิดไว้ แล้วกดดูแอปล่าสุด แตะไอคอนเบราว์เซอร์ เลือกปักหมุด'),
      el('p', 'note', 'คอมพิวเตอร์: ปิดโปรแกรมและแท็บอื่น ปิดการแจ้งเตือน'));
    var go = el('button', 'btn full', doing ? 'ทำต่อ' : 'เริ่มทำแบบทดสอบ'); go.type = 'button';
    var msg = el('p', 'warn'); msg.hidden = true; msg.setAttribute('role', 'alert');
    go.onclick = function () {
      go.disabled = true; msg.hidden = true;
      var full = document.documentElement.requestFullscreen; // iPhone ไม่รองรับ
      if (full) try { var p = full.call(document.documentElement); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      var want = location.hash;
      khit.api('quizStart', { courseId: courseId, workId: w.workId }).then(function (r) {
        go.disabled = false;
        if (location.hash !== want) return exitFull();
        if (!r.ok) { exitFull(); msg.textContent = r.error; msg.hidden = false; return; }
        if (r.done) { exitFull(); return result(courseId, w, color, r); }
        take(courseId, w, color, r);
      });
    };
    var ask = !doing && khit.extensionCard ? khit.extensionCard(courseId, w, function () { khit.showStudentWork(courseId, w.workId, khit.workHost); }) : null;
    var chat = w.chat && khit.chatCard ? khit.chatCard({ me: 'student', heading: 'ข้อความถึงครู', hint: 'ถามครูเรื่องแบบทดสอบนี้ก่อนเริ่มทำ (ไม่เกิน 500 ตัวอักษร)',
      load: function () { return khit.api('myMessages', { courseId: courseId, workId: w.workId }); },
      send: function (t) { return khit.api('askTeacher', { courseId: courseId, workId: w.workId, text: t }); } }) : null;
    show([head, rules, lock, ask, chat, go, msg].filter(Boolean));
  }
  function exitFull() {
    if (document.fullscreenElement && document.exitFullscreen) { var p = document.exitFullscreen(); if (p && p.catch) p.catch(function () {}); }
  }

  function take(courseId, w, color, r) {
    var key = 'khit_quiz_' + (khit.user ? khit.user.email + '_' : '') + w.workId;
    var local = store(key), answers = Object.assign({}, r.answers, local && local.attempt === r.attempt ? local.answers : {});
    var exam = el('div', 'exam'), paper = el('div', 'paper'), bar = el('div', 'exambar');
    var clock = el('b', 'clock'), count = el('span', 'mut'), saved = el('span', 'mut');
    var state = active = { done: false, away: false, pending: [], timer: null, saveTimer: null, blurTimer: null, sending: false };
    var deadline = r.remaining === null ? 0 : Date.now() + r.remaining;
    khit.exam = location.hash;

    function ids() { return { courseId: courseId, workId: w.workId }; }
    function answered() {
      return r.questions.filter(function (q) {
        var v = answers[q.id];
        return q.type === 'match' ? Array.isArray(v) && v.every(function (x) { return x !== null; }) : v !== undefined && v !== '';
      }).length;
    }
    function close() {
      state.done = true; active = null; khit.exam = '';
      clearInterval(state.timer); clearTimeout(state.saveTimer); clearTimeout(state.blurTimer);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', onBlur); window.removeEventListener('focus', onFocus); window.removeEventListener('pagehide', leave);
      exam.remove(); document.body.classList.remove('examining');
      exitFull();
    }
    function finish(res) {
      if (state.done) return;
      window.dispatchEvent(new CustomEvent('khit-work-changed'));
      close(); store(key, null);
      result(courseId, w, color, res);
    }
    // คำตอบจากหลังบ้าน: ส่งแล้ว (ครูส่งแทน หมดเวลา ออกครบ) ให้ปิดข้อสอบ
    function handle(res) {
      if (res.ok && res.done) { finish(res); return true; }
      return false;
    }
    function save() {
      clearTimeout(state.saveTimer); state.saveTimer = null;
      if (state.done || state.sending) return;
      saved.textContent = 'กำลังบันทึก';
      khit.api('quizSave', Object.assign(ids(), { answers: answers })).then(function (res) {
        if (state.done || handle(res)) return;
        saved.textContent = res.ok ? 'บันทึกแล้ว' : 'ยังบันทึกไม่ได้ คำตอบอยู่ในเครื่อง';
        if (res.ok) state.pending.slice().forEach(sendLeave);
      });
    }
    function changed() {
      store(key, { attempt: r.attempt, answers: answers });
      count.textContent = 'ตอบแล้ว ' + answered() + ' จาก ' + r.questions.length;
      saved.textContent = '';
      msg.hidden = true;
      if (!state.saveTimer) state.saveTimer = setTimeout(save, 6000);
    }

    // ---------- การออกจากหน้า ----------
    var cover = el('div', 'away'), coverText = el('p'), back = el('button', 'btn gold', 'กลับมาทำต่อ');
    back.type = 'button';
    back.onclick = function () { state.away = false; cover.hidden = true; };
    cover.append(el('b', '', 'ซ่อนข้อสอบแล้ว'), coverText, back);
    cover.hidden = true;
    function sendLeave(id) {
      khit.api('quizLeave', Object.assign(ids(), { leaveId: id, answers: answers })).then(function (res) {
        if (state.done || handle(res)) return;
        if (!res.ok) return;
        state.pending = state.pending.filter(function (x) { return x !== id; });
        coverText.textContent = 'คุณออกจากหน้าข้อสอบ ' + res.leaves + ' ครั้ง · ' + leaveRule({ leave: r.leave, maxLeaves: r.maxLeaves });
      });
    }
    function leave() {
      if (state.done || state.away || state.sending) return;
      state.away = true; cover.hidden = false;
      coverText.textContent = 'ระบบบันทึกการออกจากหน้าข้อสอบ';
      var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      state.pending.push(id);
      sendLeave(id);
    }
    function onHide() { if (document.hidden) leave(); }
    // แจ้งเตือนเด้งชั่วครู่ไม่นับ: ซ่อนทันที แต่นับเมื่อหายไปเกิน 1.5 วินาที
    function onBlur() {
      if (state.done || state.away) return;
      // รายการเลือกของบางเครื่องเปิดเป็นหน้าต่างของระบบ ไม่นับเป็นการออก (สลับแอปยังจับได้จาก visibilitychange)
      if (document.activeElement && document.activeElement.tagName === 'SELECT') return;
      cover.hidden = false; coverText.textContent = '';
      clearTimeout(state.blurTimer); state.blurTimer = setTimeout(leave, 1500);
    }
    function onFocus() {
      clearTimeout(state.blurTimer);
      if (!state.away) cover.hidden = true;
    }

    // ---------- คำถาม ----------
    function choice(name, text, on, pick) {
      var l = el('label', 'choice'), i = el('input');
      i.type = 'radio'; i.name = name; i.checked = on; i.onchange = function () { pick(); changed(); };
      l.append(i, el('span', '', text));
      return l;
    }
    r.questions.forEach(function (q, n) {
      var card = el('fieldset', 'card q');
      card.append(el('legend', '', 'ข้อ ' + (n + 1) + ' · ' + q.points + ' คะแนน'), el('p', 'note', q.text));
      if (q.type === 'mcq') q.options.forEach(function (o, i) { card.append(choice(q.id, o, answers[q.id] === i, function () { answers[q.id] = i; })); });
      else if (q.type === 'tf') [['ถูก', true], ['ผิด', false]].forEach(function (o) { card.append(choice(q.id, o[0], answers[q.id] === o[1], function () { answers[q.id] = o[1]; })); });
      else if (q.type === 'fill') {
        var i = el('input'), l = el('label', 'field');
        i.maxLength = 200; i.value = answers[q.id] || ''; i.autocomplete = 'off';
        i.oninput = function () { answers[q.id] = i.value; changed(); };
        l.append(document.createTextNode('คำตอบ'), i); card.append(l);
      } else q.lefts.forEach(function (left, k) {
        var s = el('select'), l = el('label', 'field');
        var none = el('option', '', 'เลือกคู่'); none.value = ''; s.append(none);
        q.rights.forEach(function (t, i) { var o = el('option', '', t); o.value = String(i); s.append(o); });
        var now = answers[q.id] && answers[q.id][k];
        s.value = now === null || now === undefined ? '' : String(now);
        s.onchange = function () {
          var list = answers[q.id] || q.lefts.map(function () { return null; });
          list[k] = s.value === '' ? null : Number(s.value); answers[q.id] = list; changed();
        };
        l.append(document.createTextNode(left), s); card.append(l);
      });
      paper.append(card);
    });

    // ---------- ส่ง ----------
    var msg = el('p', 'warn'); msg.hidden = true; msg.setAttribute('role', 'alert');
    var send = el('button', 'btn full', 'ส่งคำตอบ'), sure = null; send.type = 'button';
    function submit() {
      clearTimeout(state.saveTimer); state.saveTimer = null;
      state.sending = true; send.disabled = true; send.textContent = 'กำลังส่ง...';
      khit.api('quizSubmit', Object.assign(ids(), { answers: answers })).then(function (res) {
        state.sending = false;
        state.retryAt = Date.now() + 10000; // ส่งตอนหมดเวลาไม่สำเร็จ เว้นช่วงก่อนลองใหม่
        if (state.done || handle(res)) return;
        send.disabled = false; send.textContent = 'ส่งคำตอบ';
        msg.textContent = 'ส่งไม่สำเร็จ: ' + res.error; msg.hidden = false;
      });
    }
    send.onclick = function () {
      if (!sure) {
        var left = r.questions.length - answered();
        send.textContent = 'ยืนยันส่ง' + (left ? ' (ยังไม่ตอบ ' + left + ' ข้อ)' : '') + ' ส่งแล้วแก้ไม่ได้';
        sure = setTimeout(function () { sure = null; if (!send.disabled) send.textContent = 'ส่งคำตอบ'; }, 5000);
        return;
      }
      clearTimeout(sure); sure = null; submit();
    };
    paper.append(send, msg);

    var mark = el('div', 'watermark'); mark.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 40; i++) mark.append(el('span', '', who()));
    var info = el('div', 'examinfo'); info.append(el('b', '', w.title), count, saved);
    bar.append(info, clock);
    exam.append(bar, paper, mark, cover);
    ['copy', 'cut', 'contextmenu'].forEach(function (name) { exam.addEventListener(name, function (ev) { ev.preventDefault(); }); });
    document.body.append(exam);
    document.body.classList.add('examining');
    count.textContent = 'ตอบแล้ว ' + answered() + ' จาก ' + r.questions.length;

    function tick() {
      if (!deadline) return;
      var left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      clock.textContent = Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
      clock.classList.toggle('low', left <= 60);
      if (!left && !state.sending && !(Date.now() < state.retryAt)) submit();
    }
    tick();
    state.timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onBlur); window.addEventListener('focus', onFocus); window.addEventListener('pagehide', leave);
  }

  khit.showQuiz = function (courseId, w, color) {
    color = color || '#1B7F68';
    if (w.sub && w.sub.status === 'graded') {
      var want = location.hash;
      return khit.api('quizResult', { courseId: courseId, workId: w.workId }).then(function (r) {
        if (location.hash !== want) return;
        if (!r.ok) return show([link('btn line', 'กลับไปหน้าวิชา', '#course/' + courseId), el('p', 'mut', r.error)]);
        result(courseId, w, color, r);
      });
    }
    intro(courseId, w, color);
  };
})();
