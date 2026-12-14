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

  // วงกลมเขียวพร้อมเครื่องหมายถูก (เรียนครบ)
  khit.tick = function (cls) {
    var box = el('span', 'tick' + (cls ? ' ' + cls : ''));
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'เรียนครบแล้ว');
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', 'M5 13l4 4 10-10'); svg.append(p); box.append(svg);
    return box;
  };
})();
