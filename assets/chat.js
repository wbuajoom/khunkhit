// ข้อความในงาน ใช้ร่วมกัน: นักเรียนถามครู ครูตอบ (กรอบเล็ก ๆ ต่องานต่อคน)
(function () {
  var el = khit.el;

  function when(ms) {
    var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return khit.thaiWhen(d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()));
  }

  // opts: { me: 'student'|'teacher', load: fn→Promise(res), send: fn(text)→Promise(res), hint, heading }
  khit.chatCard = function (opts) {
    var box = el('section', 'card chat'), list = el('div', 'bubbles'), form = el('form', 'chatform');
    var text = el('textarea'), go = el('button', 'btn', 'ส่งข้อความ'), msg = el('p', 'warn');
    text.rows = 2; text.maxLength = 500; text.placeholder = opts.hint || 'พิมพ์ข้อความ'; text.setAttribute('aria-label', 'ข้อความ');
    go.type = 'submit'; msg.hidden = true; msg.setAttribute('role', 'alert');
    form.append(text, go);
    box.append(el('h2', '', opts.heading || 'ข้อความ'), list, form, msg);

    function draw(res) {
      if (!res.ok) { list.replaceChildren(el('p', 'mut', res.error)); form.hidden = true; return; }
      if (!res.messages.length) list.replaceChildren(el('p', 'mut', opts.me === 'student' ? 'ยังไม่มีข้อความ ถามครูเรื่องงานนี้ได้ที่นี่' : 'ยังไม่มีข้อความ'));
      else list.replaceChildren.apply(list, res.messages.map(function (m) {
        var b = el('div', 'bubble ' + (m.from === opts.me ? 'mine' : 'theirs'));
        b.append(el('p', '', m.text), el('small', 'mut', (m.from === 'teacher' ? 'ครู · ' : '') + when(m.at)));
        return b;
      }));
      var canSend = opts.me === 'teacher' || (res.chat && !res.closed);
      form.hidden = !canSend;
      if (!canSend && opts.me === 'student') list.append(el('p', 'mut', res.closed ? 'วิชานี้ปิดแล้ว ส่งข้อความไม่ได้' : 'ครูยังไม่เปิดให้ส่งข้อความในวิชานี้'));
      list.scrollTop = list.scrollHeight;
    }
    function reload() { return opts.load().then(draw); }
    form.onsubmit = function (ev) {
      ev.preventDefault();
      if (!text.value.trim()) return;
      go.disabled = true; msg.hidden = true;
      opts.send(text.value).then(function (r) {
        go.disabled = false;
        if (!r.ok) { msg.textContent = r.error; msg.hidden = false; return; }
        text.value = '';
        reload();
      });
    };
    box.reload = reload;
    reload();
    return box;
  };
})();
