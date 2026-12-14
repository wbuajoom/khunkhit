// ประกาศ: การ์ดที่แสดงทั้งฝั่งนักเรียนและครู และเครื่องหมายถูกเมื่อเรียนครบ
(function () {
  var el = khit.el;

  function when(ms) {
    var d = new Date(ms + 7 * 3600000);
    return d.getUTCDate() + ' ' + khit.months[d.getUTCMonth()] + ' ' + (d.getUTCFullYear() + 543);
  }
  khit.newsCard = function (a, extra) {
    var box = el('article', 'card news');
    var head = el('div', 'newshead'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    ['M3 11l18-5v12L3 14v-3z', 'M11.6 16.8a3 3 0 1 1-5.8-1.6'].forEach(function (d) {
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.append(p);
    });
    head.append(svg, el('b', 'note', a.title));
    box.append(head);
    if (a.body) box.append(el('p', 'note', a.body));
    box.append(el('p', 'mut', [a.author, when(a.createdAt), extra || ''].filter(Boolean).join(' · ')));
    return box;
  };

  function mark(cls, label, path) {
    var box = el('span', cls);
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', label);
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', path); svg.append(p); box.append(svg);
    return box;
  }
  // วงกลมเขียวพร้อมเครื่องหมายถูก (เรียนครบ)
  khit.tick = function (cls) { return mark('tick' + (cls ? ' ' + cls : ''), 'เรียนครบแล้ว', 'M5 13l4 4 10-10'); };
  // วงกลมเหลืองพร้อมนาฬิกาทราย (ส่งแล้ว รอครูตรวจ)
  khit.hourglass = function (cls) {
    return mark('tick waiting' + (cls ? ' ' + cls : ''), 'รอครูตรวจ',
      'M6 3h12M6 21h12M7 3v3c0 3 5 4 5 6s-5 3-5 6v3M17 3v3c0 3-5 4-5 6s5 3 5 6v3');
  };
  khit.isWaiting = function (it) { return !!it.sub && it.sub.status === 'submitted'; };
})();
