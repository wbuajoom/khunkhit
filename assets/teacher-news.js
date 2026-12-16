// ครู/ผู้ดูแล: ประกาศในวิชา (#news/<courseId>) และประกาศหน้าแรกนักเรียน (#news)
(function () {
  var $ = khit.$, el = khit.el;

  function field(label, input) {
    var l = el('label', 'field wide');
    l.append(document.createTextNode(label), input);
    return l;
  }

  function send(action, body, b, done) {
    b.disabled = true;
    var at = location.hash;
    khit.api(action, body).then(function (r) {
      b.disabled = false;
      if (!r.ok) return khit.toast(r.error, true);
      khit.toast(typeof done === 'function' ? done(r) : done);
      if (location.hash === at) khit.showNews(at.split('/')[1] || '');
    });
  }

  function form(courseId, r) {
    var f = el('form', 'card formrow');
    var title = el('input'); title.required = true; title.maxLength = 120;
    var body = el('textarea'); body.rows = 4; body.maxLength = 1000;
    var target = el('select');
    if (!courseId) {
      [['all', 'นักเรียนทุกคน']].concat(r.targets.map(function (c) { return [c.courseId, 'นักเรียนวิชา ' + c.title]; })).forEach(function (o) {
        var n = el('option', '', o[1]); n.value = o[0]; target.append(n);
      });
    }
    var label = courseId || r.admin ? 'ประกาศ' : 'ส่งคำขอเผยแพร่';
    var save = el('button', 'btn', label); save.type = 'submit';
    f.append(el('h2', 'wide', courseId ? 'ประกาศถึงนักเรียนในวิชานี้' : r.admin ? 'ประกาศบนหน้าแรกนักเรียน' : 'ขอประกาศบนหน้าแรกนักเรียน'),
      field('หัวข้อ', title), field('รายละเอียด', body));
    if (!courseId) f.append(field('ผู้รับ', target));
    if (!courseId && !r.admin) f.append(el('p', 'mut wide', 'ผู้ดูแลระบบต้องอนุมัติก่อน นักเรียนจึงจะเห็น'));
    f.append(save);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      send('newsSave', { courseId: courseId, title: title.value, body: body.value, target: target.value }, save,
        function (res) { return res.status === 'pending' ? 'ส่งคำขอแล้ว รอผู้ดูแลอนุมัติ' : 'ประกาศแล้ว'; });
    };
    return f;
  }

  function item(courseId, a, admin) {
    var extra = courseId ? '' : 'ถึง ' + a.targetName;
    var card = khit.newsCard(a, extra), acts = el('div', 'acts');
    var state = { pending: ['รออนุมัติ', 'wait'], rejected: ['ไม่อนุมัติ', 'back'], published: ['เผยแพร่แล้ว', 'ok'] }[a.status];
    if (!courseId) acts.append(khit.chip(state));
    if (a.note) card.append(el('p', 'mut', 'เหตุผลจากผู้ดูแล: ' + a.note));
    if (!courseId && admin && a.status === 'pending') {
      var reason = el('input'); reason.maxLength = 200; reason.placeholder = 'เหตุผล (ถ้าไม่อนุมัติ)';
      var wrap = field('ข้อความถึงครู', reason);
      var yes = el('button', 'btn small', 'อนุมัติ'), no = el('button', 'btn danger small', 'ไม่อนุมัติ');
      yes.type = no.type = 'button';
      yes.onclick = function () { send('newsDecide', { annId: a.annId, approve: true }, yes, 'เผยแพร่แล้ว'); };
      no.onclick = function () { send('newsDecide', { annId: a.annId, approve: false, note: reason.value }, no, 'ไม่อนุมัติแล้ว'); };
      card.append(wrap);
      acts.append(yes, no);
    }
    var del = khit.confirmButton('ลบ', 'ยืนยันลบ', function (b) { send('newsDelete', { annId: a.annId }, b, 'ลบแล้ว'); });
    del.classList.add('small');
    acts.append(del);
    card.append(acts);
    return card;
  }

  khit.showNews = function (courseId) {
    var box = $('news'), want = location.hash;
    box.replaceChildren(el('div', 'sk'));
    khit.api('newsList', { courseId: courseId }).then(function (r) {
      if (location.hash !== want) return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      if (r.course) khit.setCourse(r.course);
      var head = el('h1', '', courseId ? 'ประกาศในวิชา' : 'ประกาศหน้าแรก');
      if (courseId) { var back = khit.link('btn line small', 'กลับภาพรวม', '#progress/' + courseId); var hb = el('div', 'head'); hb.append(head, back); head = hb; }
      var list = r.news.map(function (a) { return item(courseId, a, r.admin); });
      if (!list.length) list = [el('p', 'mut', 'ยังไม่มีประกาศ')];
      box.replaceChildren.apply(box, [head, form(courseId, r)].concat(list));
    });
  };
})();
