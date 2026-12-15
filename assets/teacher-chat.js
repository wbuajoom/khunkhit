// ครู: อ่านและตอบข้อความของนักเรียนในงานหนึ่งชิ้น
(function () {
  var $ = khit.$, el = khit.el;
  khit.showChat = function (courseId, workId, enrollId) {
    var box = $('content');
    box.replaceChildren(el('div', 'sk'));
    var want = location.hash;
    khit.api('workMessages', { courseId: courseId, workId: workId, enrollId: enrollId }).then(function (r) {
      if (location.hash !== want) return;
      if (!r.ok) return box.replaceChildren(el('p', 'mut', r.error));
      var head = el('div', 'head');
      head.append(el('h1', '', 'ข้อความ · ' + r.student.name), khit.link('btn line small', 'กลับ', '#work/' + courseId + '/' + workId));
      var info = el('p', 'mut', r.student.classRoom + ' เลขที่ ' + r.student.number + ' · งาน ' + r.work.title);
      var card = khit.chatCard({ me: 'teacher', heading: 'ข้อความในงานนี้', hint: 'ตอบนักเรียน (ไม่เกิน 500 ตัวอักษร) นักเรียนจะได้รับอีเมลแจ้ง',
        load: function () { return khit.api('workMessages', { courseId: courseId, workId: workId, enrollId: enrollId }); },
        send: function (t) { return khit.api('replyStudent', { courseId: courseId, workId: workId, enrollId: enrollId, text: t }); } });
      var open = khit.link('btn line', 'เปิดดูงานของนักเรียน', '#work/' + courseId + '/' + workId + '/' + enrollId);
      box.replaceChildren(head, info, card, open);
    });
  };
})();
