// นักเรียนเรียน: มุมมอง "ห้องสมุด" ของหน้าวิชา (ภาพไอโซเมตริก ชั้นหนังสือ = หน่วย เล่ม = รายการเรียน)
// ใช้ข้อมูล myPath เดิมทั้งหมด ไม่เรียกหลังบ้านเพิ่ม ; ตัวละครเก็บในเครื่องนักเรียนเท่านั้น ; มุมมองรายการเดิมยังเป็นทางสำรองเสมอ
(function () {
  var el = khit.el, link = khit.link;
  var NS = 'http://www.w3.org/2000/svg';
  var OX = 320, OY = 205, N = 7, HW = 40, HH = 20, PAGE = 3, SHX = [0.4, 2.6, 4.8], LANE = 6.4;
  var INK = '#2B2540', BOOKC = ['#FF7A8A', '#FFC247', '#4CB8FF', '#8B7CFF', '#FF9F5A', '#F58AD0'], DONEC = '#2FCB8F';
  var UCOL = ['#FF7A8A', '#2FCB8F', '#4CB8FF', '#8B7CFF', '#FF9F5A', '#F58AD0'];
  var DEF = { name: 'ฉัน', skin: '#F5BC93', hair: 1, hairColor: '#6B3F2A', shirt: '#4338CA', glasses: 0, hat: 0, face: 0 };
  var SK = ['#FFD9B8', '#F5BC93', '#D99A6C', '#B07148', '#7A4A2E'], HC = ['#2B2540', '#6B3F2A', '#C98A3B', '#E8C15A', '#FF7A8A', '#8B7CFF'], SC = ['#4338CA', '#0F766E', '#FF7A8A', '#FFC247', '#4CB8FF', '#7BD34F'];

  /* ---------- เก็บค่าในเครื่อง (ใช้ไม่ได้ก็ข้าม) ---------- */
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ข้าม */ } }
  function myCfg() { var c = load('khit_avatar', {}); return Object.assign({}, DEF, c && typeof c === 'object' ? c : {}); }
  khit.libraryMode = function () { return load('khit_course_view', 'library') === 'list' ? 'list' : 'library'; };
  khit.setLibraryMode = function (m) { save('khit_course_view', m); };

  /* ---------- วาดไอโซเมตริก ---------- */
  function P(x, y, z) { return [OX + (x - y) * HW, OY + (x + y) * HH - (z || 0)]; }
  function pts(a) { return a.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  function rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function hex(a) { return '#' + a.map(function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); }).join(''); }
  function mix(h, t, k) { var a = rgb(h), b = rgb(t); return hex(a.map(function (v, i) { return v + (b[i] - v) * k; })); }
  function poly(a, f) { return '<polygon points="' + pts(a) + '" fill="' + f + '" stroke="' + f + '" stroke-width=".8" stroke-linejoin="round"/>'; }
  function box(x, y, w, d, h, z, c) {
    var z0 = z || 0;
    return poly([P(x, y + d, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + h), P(x, y + d, z0 + h)], c) +
      poly([P(x + w, y, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + h), P(x + w, y, z0 + h)], mix(c, '#1E1B3A', .2)) +
      poly([P(x, y, z0 + h), P(x + w, y, z0 + h), P(x + w, y + d, z0 + h), P(x, y + d, z0 + h)], mix(c, '#ffffff', .28));
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function label(sx, sy, w, text, dot, badge) {
    var r = '<g style="pointer-events:none"><rect x="' + (sx - w / 2) + '" y="' + (sy - 12) + '" width="' + w + '" height="24" rx="12" fill="#fff" opacity=".97"/>' +
      (dot ? '<circle cx="' + (sx - w / 2 + 13) + '" cy="' + sy + '" r="5" fill="' + dot + '"/>' : '') +
      '<text x="' + (sx + (dot ? 6 : 0)) + '" y="' + (sy + 5) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + INK + '">' + esc(text) + '</text>';
    if (badge) r += badge(sx, sy, w);
    return r + '</g>';
  }
  function waitBadge(cx, cy) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="13" fill="#FDECC0"/><path d="M' + (cx - 5) + ' ' + (cy - 7) + 'h10M' + (cx - 5) + ' ' + (cy + 7) + 'h10M' + (cx - 4) + ' ' + (cy - 7) + 'c0 5 4 6 4 7s-4 2-4 7M' + (cx + 4) + ' ' + (cy - 7) + 'c0 5-4 6-4 7s4 2 4 7" fill="none" stroke="#5C4100" stroke-width="2" stroke-linecap="round"/>';
  }
  function WR(gx0) { var p = P(gx0, 0.35, 0); return 'matrix(1 .5 0 -1 ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')'; }
  function WL(gy0) { var p = P(0, gy0, 0); return 'matrix(-1 .5 0 -1 ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')'; }

  function shell() {
    var s = '<ellipse cx="' + OX + '" cy="' + (P(N / 2, N / 2, -16)[1] + 18) + '" rx="300" ry="70" fill="#3b2f5e" opacity=".14"/>';
    s += poly([P(0, N, 0), P(N, N, 0), P(N, N, -16), P(0, N, -16)], '#C9A06B') + poly([P(N, 0, 0), P(N, N, 0), P(N, N, -16), P(N, 0, -16)], '#B28B58');
    for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) s += poly([P(i, j, 0), P(i + 1, j, 0), P(i + 1, j + 1, 0), P(i, j + 1, 0)], (i + j) % 2 ? '#F7DFB9' : '#F2D5A6');
    s += poly([P(0, 0, 0), P(N, 0, 0), P(N, 0, 150), P(0, 0, 150)], '#C9D6FA') + poly([P(0, 0, 0), P(0, N, 0), P(0, N, 150), P(0, 0, 150)], '#DDE6FF');
    s += '<polyline points="' + pts([P(N, 0, 150), P(0, 0, 150), P(0, N, 150)]) + '" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" opacity=".9"/>';
    s += poly([P(1.3, 1.7, 0), P(5.9, 1.7, 0), P(5.9, 3.9, 0), P(1.3, 3.9, 0)], '#FFC3D6') + poly([P(1.6, 2.0, 0), P(5.6, 2.0, 0), P(5.6, 3.6, 0), P(1.6, 3.6, 0)], '#FFD3E1');
    return s;
  }

  // ชั้นหนังสือ: u = { i, count, doneAt(k), titles[], locked, now, wait, color, num, short, compact }
  function shelf(u, slot) {
    var gx0 = SHX[slot], lock = u.locked, n = u.count, s = '';
    var wood = lock ? '#D9D6E6' : '#E9B27C';
    var g = box(gx0, 0, 1.8, 0.35, 112, 0, wood);
    g += '<g transform="' + WR(gx0) + '"><rect x="0" y="0" width="72" height="112" fill="' + wood + '"/><rect x="5" y="6" width="62" height="100" fill="' + (lock ? '#B9B5CC' : '#C98E5A') + '"/>' +
      '<rect x="5" y="6" width="62" height="5" fill="' + (lock ? '#E6E3F0' : '#F2C597') + '"/><rect x="5" y="56" width="62" height="5" fill="' + (lock ? '#E6E3F0' : '#F2C597') + '"/>';
    function book(bx, base, h, col, k) {
      var d = !lock && u.doneAt(k), t = u.titles[k] || ('เล่ม ' + (k + 1));
      var b = '<g class="libbook" data-book="' + u.i + ':' + k + '" tabindex="0" role="button" aria-label="' + esc(t) + (d ? ' เรียนแล้ว' : '') + '">' +
        '<rect x="' + bx + '" y="' + base + '" width="12" height="' + h + '" fill="' + col + '"/><rect x="' + (bx + 2) + '" y="' + (base + h - 9) + '" width="8" height="3" fill="#fff" opacity=".55"/>';
      if (d) b += '<circle cx="' + (bx + 6) + '" cy="' + (base + 12) + '" r="5" fill="#fff"/><path d="M' + (bx + 3.2) + ' ' + (base + 12) + 'l2 -2.2l3.6 4" fill="none" stroke="#0F766E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
      return b + '</g>';
    }
    if (n > 8) {
      // เล่มที่เรียนแล้วซ้อนเป็นกอง เหลือเล่มที่ยังไม่เรียนตั้งอยู่บนชั้น
      var left = [], doneN = 0;
      for (var k0 = 0; k0 < n; k0++) { if (!lock && u.doneAt(k0)) doneN++; else left.push(k0); }
      left.slice(0, 6).forEach(function (k, j) {
        var row = j < 3, x = 8 + (j % 3) * 15 + (row ? 0 : 0);
        g += book(row ? 8 + j * 15 : 8 + (j - 3) * 15, row ? 61 : 11, 28 + ((k * 7) % 4) * 4, lock ? '#C9C6D9' : BOOKC[k % 6], k);
      });
      for (var p = 0; p < Math.min(5, Math.ceil(doneN / 2)); p++) g += '<rect x="' + (9 + (p % 2) * 2) + '" y="' + (11 + p * 7) + '" width="26" height="6" fill="' + (p % 2 ? '#5BDDBA' : DONEC) + '" style="pointer-events:none"/>';
      if (doneN) g += '<rect x="42" y="14" width="22" height="12" rx="6" fill="#fff"/><text transform="scale(1 -1)" x="53" y="-5" text-anchor="middle" font-size="9" font-weight="700" fill="#0F766E">' + doneN + '</text>';
    } else {
      var A = Math.ceil(n / 2);
      [[0, A, 61], [A, n, 11]].forEach(function (r) {
        var cnt = r[1] - r[0]; if (cnt <= 0) return;
        var tot = cnt * 12 + (cnt - 1) * 3, x0 = 36 - tot / 2;
        for (var k = r[0]; k < r[1]; k++) {
          var d = !lock && u.doneAt(k);
          g += book(x0 + (k - r[0]) * 15, r[2], 28 + ((k * 13 + u.i * 5) % 4) * 4, lock ? '#C9C6D9' : (d ? DONEC : BOOKC[(k + u.i * 2) % 6]), k);
        }
      });
    }
    if (lock) {
      g += '<rect x="5" y="6" width="62" height="100" fill="#fff" opacity=".35" style="pointer-events:none"/><rect x="-4" y="30" width="80" height="9" fill="#F6D58A" opacity=".92" transform="rotate(34 36 34)" style="pointer-events:none"/><rect x="-4" y="70" width="80" height="9" fill="#F6D58A" opacity=".92" transform="rotate(-34 36 74)" style="pointer-events:none"/>' +
        '<path d="M28 62v-8a8 8 0 0 1 16 0v8" fill="none" stroke="#5B5878" stroke-width="4" stroke-linecap="round"/><rect x="22" y="44" width="28" height="22" rx="6" fill="#8A86A3"/><circle cx="36" cy="55" r="3" fill="#fff"/>';
    }
    if (u.now) g += '<rect x="-3" y="-3" width="78" height="118" fill="none" stroke="#0B6FB0" stroke-width="3" style="pointer-events:none"/>';
    g += '</g>';
    var mid = P(gx0 + 0.9, 0.2, 0), txt = u.compact ? String(u.num) : u.num + ' · ' + u.short;
    if (!u.compact && txt.length > 14) txt = txt.slice(0, 13) + '…';
    var w = u.compact ? 46 : Math.max(60, Math.min(120, txt.length * 8 + 28));
    var fl = label(mid[0], mid[1] - 128, w, txt, lock ? '#8A86A3' : u.color, u.wait ? function (sx, sy, ww) { return waitBadge(sx - ww / 2 - 4, sy - 2); } : null);
    if (u.now) fl += '<g style="pointer-events:none"><rect x="' + (mid[0] - 28) + '" y="' + (mid[1] - 166) + '" width="56" height="22" rx="11" fill="#0B6FB0"/><text x="' + mid[0] + '" y="' + (mid[1] - 151) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">เรียนอยู่</text></g>';
    return { d: -2 + slot * 0.01, svg: '<g class="libhot" data-go="shelf:' + u.i + '" tabindex="0" role="button" aria-label="' + esc('หน่วยที่ ' + u.num + ' ' + u.short + (lock ? ' ยังล็อกอยู่' : '')) + '">' + g + '</g>' + fl };
  }
  function hot(go, name, svg, d) { return { d: d, svg: '<g class="libhot" data-go="' + go + '" tabindex="0" role="button" aria-label="' + esc(name) + '">' + svg + '</g>' }; }
  function board(news) {
    var g = '<g transform="' + WL(0.5) + '"><rect x="0" y="22" width="72" height="92" fill="#8B7CFF"/><rect x="5" y="27" width="62" height="82" fill="#fff"/>' +
      '<g transform="rotate(-4 20 90)"><rect x="9" y="78" width="26" height="24" fill="#FFC247"/><rect x="13" y="92" width="18" height="2" fill="#fff"/></g>' +
      '<g transform="rotate(5 52 92)"><rect x="40" y="76" width="24" height="26" fill="#FF7A8A"/><rect x="44" y="92" width="16" height="2" fill="#fff"/></g>' +
      '<rect x="14" y="36" width="46" height="30" fill="#4CB8FF"/><rect x="19" y="52" width="36" height="2" fill="#fff"/></g>';
    var m = P(0, 1.75, 0);
    return hot('board', 'ประกาศ', g + label(m[0], m[1] - 128, 84, 'ประกาศ', '#8B7CFF', news ? function (sx, sy, w) { return '<circle cx="' + (sx + w / 2 - 2) + '" cy="' + (sy - 12) + '" r="10" fill="#C2324B"/><text x="' + (sx + w / 2 - 2) + '" y="' + (sy - 7.5) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">' + news + '</text>'; } : null), -2);
  }
  function win() {
    return { d: -2, svg: '<g transform="' + WL(3.1) + '" style="pointer-events:none"><rect x="0" y="52" width="78" height="76" fill="#fff"/><rect x="5" y="57" width="68" height="66" fill="#9FD6FF"/><rect x="37" y="57" width="4" height="66" fill="#fff"/><rect x="5" y="88" width="68" height="4" fill="#fff"/><path d="M12 100l16-16 14 14 10-8 14 14v12H12z" fill="#fff" opacity=".35"/></g>' };
  }
  function sofa(n) {
    var c = '#2FBF9B', s = box(0.3, 3.95, 0.95, 2.1, 20, 0, c) + box(0.3, 3.95, 0.3, 2.1, 52, 0, mix(c, '#1E1B3A', .08)) + box(0.3, 3.8, 0.95, 0.25, 36, 0, '#25A688') + box(0.3, 5.95, 0.95, 0.25, 36, 0, '#25A688') + box(0.65, 4.15, 0.55, 0.85, 8, 20, '#5BDDBA') + box(0.65, 5.05, 0.55, 0.85, 8, 20, '#5BDDBA');
    var m = P(0.8, 5.0, 66);
    return hot('sofa', 'นัดหมาย', s + label(m[0], m[1] - 6, 82, 'นัดหมาย', '#1B7F68'), 5.9);
  }
  function counter() {
    var s = box(2.6, 4.95, 2.0, 0.75, 34, 0, '#FFC247') + box(2.5, 4.85, 2.2, 0.95, 6, 34, '#FFD878') + box(3.4, 5.15, 0.4, 0.2, 4, 40, '#2B2540') + box(3.0, 5.15, 1.2, 0.1, 36, 44, '#2B2540');
    var o = P(3.0, 5.25, 44);
    s += '<g transform="matrix(1 .5 0 -1 ' + o[0].toFixed(1) + ' ' + o[1].toFixed(1) + ')"><rect x="3" y="3" width="42" height="28" rx="2" fill="#E3EEFF"/><rect x="7" y="18" width="24" height="9" rx="4" fill="#4CB8FF"/><rect x="11" y="21.5" width="14" height="2" rx="1" fill="#fff"/><rect x="15" y="6" width="26" height="9" rx="4" fill="#2FCB8F"/><rect x="19" y="9.5" width="18" height="2" rx="1" fill="#fff"/></g>';
    s += box(4.0, 5.2, 0.35, 0.4, 7, 40, '#4CB8FF') + box(4.02, 5.22, 0.3, 0.35, 6, 47, '#FF7A8A');
    var m = P(3.6, 5.7, 17);
    return hot('counter', 'ถามครู', s + label(m[0], m[1], 80, 'ถามครู', '#FF7A8A'), 8.9);
  }
  function desk(wait) {
    var s = '';
    [[5.3, 5.0], [6.5, 5.0], [5.3, 5.6], [6.5, 5.6]].forEach(function (l) { s += box(l[0], l[1], 0.14, 0.14, 30, 0, '#3A9BE0'); });
    s += box(5.2, 4.9, 1.55, 0.9, 6, 30, '#4CB8FF') + '<polygon points="' + pts([P(5.55, 5.1, 36), P(5.95, 5.1, 36), P(5.95, 5.5, 36), P(5.55, 5.5, 36)]) + '" fill="#fff"/>' + box(6.2, 5.2, 0.2, 0.2, 14, 36, '#FF9F5A');
    var m = P(6.0, 5.35, 58);
    return hot('desk', 'ใบงาน', s + label(m[0], m[1] - 6, 74, 'ใบงาน', '#4CB8FF', wait ? function (sx, sy, w) { return waitBadge(sx + w / 2 + 2, sy - 2); } : null), 10.6);
  }
  function plant(gx, gy) {
    var p = P(gx, gy, 20);
    return { d: gx + gy + 0.3, svg: box(gx - .2, gy - .2, .4, .4, 20, 0, '#FF9F5A') + '<ellipse cx="' + (p[0] - 9) + '" cy="' + (p[1] - 16) + '" rx="8" ry="18" transform="rotate(-24 ' + (p[0] - 9) + ' ' + (p[1] - 16) + ')" fill="#2FCB8F"/><ellipse cx="' + (p[0] + 9) + '" cy="' + (p[1] - 18) + '" rx="8" ry="19" transform="rotate(24 ' + (p[0] + 9) + ' ' + (p[1] - 18) + ')" fill="#25A688"/><ellipse cx="' + p[0] + '" cy="' + (p[1] - 22) + '" rx="8" ry="20" fill="#5BDDBA"/>' };
  }

  /* ---------- ตัวละคร ---------- */
  function av(c) {
    var sk = c.skin, hr = c.hairColor, sh = c.shirt, pn = '#4B4F9E', back = '', front = '';
    var fr = '<path d="M-26 -80C-28 -113 28 -113 26 -80C22 -92 8 -97 -4 -91C-12 -87 -20 -86 -26 -80Z" fill="' + hr + '"/>';
    if (c.hair === 0) front = fr;
    if (c.hair === 1) { back = '<rect x="-29" y="-108" width="58" height="54" rx="25" fill="' + hr + '"/>'; front = fr; }
    if (c.hair === 2) { back = '<circle cx="0" cy="-113" r="11" fill="' + hr + '"/>'; front = fr; }
    if (c.hair === 3) {
      back = '<circle cx="-27" cy="-82" r="11" fill="' + hr + '"/><circle cx="27" cy="-82" r="11" fill="' + hr + '"/>';
      front = '<circle cx="-15" cy="-101" r="11" fill="' + hr + '"/><circle cx="0" cy="-106" r="12" fill="' + hr + '"/><circle cx="15" cy="-101" r="11" fill="' + hr + '"/><path d="M-24 -88C-14 -98 14 -98 24 -88C14 -94 -14 -94 -24 -88Z" fill="' + hr + '"/>';
    }
    var eyes, mouth;
    if (c.face === 2) {
      eyes = '<ellipse cx="-9" cy="-80" rx="3.4" ry="2.2" fill="' + INK + '"/><ellipse cx="9" cy="-80" rx="3.4" ry="2.2" fill="' + INK + '"/>';
      mouth = '<path d="M-5 -68H5" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>';
    } else {
      eyes = '<ellipse cx="-9" cy="-80" rx="3.2" ry="4.2" fill="' + INK + '"/><ellipse cx="9" cy="-80" rx="3.2" ry="4.2" fill="' + INK + '"/><circle cx="-8" cy="-81.5" r="1.1" fill="#fff"/><circle cx="10" cy="-81.5" r="1.1" fill="#fff"/>';
      mouth = c.face === 1 ? '<path d="M-7 -70Q0 -59 7 -70Z" fill="#C2415A"/>' : '<path d="M-6 -69Q0 -63 6 -69" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>';
    }
    var gl = c.glasses ? '<g fill="rgba(255,255,255,.25)" stroke="' + INK + '" stroke-width="2.2"><circle cx="-9" cy="-80" r="8"/><circle cx="9" cy="-80" r="8"/></g><path d="M-1 -80H1M-17 -80L-25 -83M17 -80L25 -83" stroke="' + INK + '" stroke-width="2" fill="none"/>' : '';
    var hat = '';
    if (c.hat === 1) hat = '<path d="M-26 -86C-26 -113 26 -113 26 -86Z" fill="#FF7A8A"/><rect x="4" y="-91" width="32" height="8" rx="4" fill="#E85C70"/>';
    if (c.hat === 2) hat = '<path d="M-26 -84C-26 -118 26 -118 26 -84Z" fill="#FFC247"/><rect x="-28" y="-94" width="56" height="13" rx="6.5" fill="#F0A91E"/><circle cx="0" cy="-119" r="7" fill="#FFD878"/>';
    return '<g class="flip"><ellipse cx="0" cy="3" rx="27" ry="12" fill="#2a2160" opacity=".18"/>' +
      '<g class="legL"><rect x="-13" y="-27" width="12" height="25" rx="6" fill="' + pn + '"/><ellipse cx="-8" cy="-2" rx="9.5" ry="5" fill="#fff"/></g>' +
      '<g class="legR"><rect x="1" y="-27" width="12" height="25" rx="6" fill="' + pn + '"/><ellipse cx="8" cy="-2" rx="9.5" ry="5" fill="#fff"/></g>' +
      '<g class="bob"><g class="armL"><rect x="-31" y="-61" width="12" height="29" rx="6" fill="' + sh + '"/><circle cx="-25" cy="-31" r="6" fill="' + sk + '"/></g>' +
      '<g class="armR"><rect x="19" y="-61" width="12" height="29" rx="6" fill="' + sh + '"/><circle cx="25" cy="-31" r="6" fill="' + sk + '"/></g>' +
      '<rect x="-21" y="-65" width="42" height="45" rx="20" fill="' + sh + '"/>' + back +
      '<circle cx="0" cy="-82" r="25" fill="' + sk + '"/><circle cx="-16" cy="-71" r="5" fill="#FF8FA3" opacity=".5"/><circle cx="16" cy="-71" r="5" fill="#FF8FA3" opacity=".5"/>' +
      eyes + mouth + front + gl + hat + '</g></g>';
  }
  function tagSvg(name) {
    var w = Math.max(64, name.length * 15 + 28);
    return '<g transform="translate(0 -138)"><rect x="' + (-w / 2) + '" y="-18" width="' + w + '" height="28" rx="14" fill="#fff"/><text x="0" y="3" text-anchor="middle" font-size="22" font-weight="700" fill="' + INK + '">' + esc(name) + '</text></g>';
  }

  /* ---------- ห้องสมุดของหนึ่งวิชา ---------- */
  function flatItems(path) { return path.units.reduce(function (a, u) { return a.concat(u.items); }, []); }

  var lastPos = {}; // ตำแหน่งตัวละครล่าสุดของแต่ละวิชา วาดห้องใหม่แล้วไม่เริ่มกลางห้อง
  function render(path, id) {
    var cfg = myCfg(), units = path.units, total = units.length;
    var now = khit.currentUnit(path), nowUnit = now ? now.unit : null;
    var works, lives, waitingWork, markedNow = '';
    var root = el('section', 'lib'), roomBox = el('div', 'libroom'), svg = document.createElementNS(NS, 'svg');
    var pager = el('div', 'libpager'), panel = el('div', 'card libpanel'), itemCard = el('section', 'card libitemcard'), tocBox = el('details', 'libtoc');
    svg.setAttribute('viewBox', '0 20 640 540'); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'ห้องสมุดของวิชา แตะชั้นหนังสือหรือสิ่งของเพื่อให้ตัวละครเดินไปหา');
    var me2 = el('button', 'libme-btn', 'ปรับตัวละคร');
    me2.type = 'button'; me2.onclick = function () { openCustomizer(); };
    roomBox.append(svg, me2);
    function emptyItem() {
      itemCard.classList.add('empty');
      var h = el('h2', '', 'เนื้อหารายการ'); itemCard.replaceChildren(h, el('p', 'mut', 'แตะหนังสือบนชั้น หรือเลือกรายการจากการ์ดหน่วย เนื้อหาจะขึ้นที่นี่'));
    }
    emptyItem();
    // บนสุดของฝั่งเนื้อหา: สถานะทั้งวิชา (เรียนครบ / รอครูตรวจ) แล้วค่อยเป็นเนื้อหารายการ
    var right = el('div', 'libright'), doneBox = el('div', 'libdone');
    right.append(doneBox, itemCard);
    function drawDone() {
      if (!path.complete) return doneBox.replaceChildren();
      var waiting = path.units.some(function (u) { return u.items.some(khit.isWaiting); });
      var all = el('section', 'card ' + (waiting ? 'pendingcheck' : 'done'));
      all.append(waiting ? khit.hourglass('big') : khit.tick('big'), el('b', '', waiting ? 'ส่งครบแล้ว รอครูตรวจ' : 'เรียนครบแล้ว'));
      doneBox.replaceChildren(all);
    }
    drawDone();
    root.append(roomBox, pager, tocBox, panel, right);

    var start = nowUnit ? Math.floor(units.indexOf(nowUnit) / PAGE) * PAGE : 0;
    var me = null, parts = {}, pos = lastPos[id] ? { x: lastPos[id].x, y: lastPos[id].y } : { x: 3.5, y: 2.6 }, route = [], walking = false, onArrive = null, phase = 0, face = 1, arriveT = 9, raf = 0, last = 0, lastDraw = 0, view = { t: 'idle' };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches, SPEED = reduce ? 40 : 2.3;

    function sync() {
      units = path.units; total = units.length;
      works = flatItems(path).filter(function (it) { return it.kind === 'work'; });
      lives = flatItems(path).filter(function (it) { return it.kind === 'live'; });
      waitingWork = works.some(khit.isWaiting);
    }
    sync();
    var DEST = { board: { x: 1.0, y: 2.0 }, sofa: { x: 1.9, y: 5.0, z: 'A' }, counter: { x: 3.6, y: LANE }, desk: { x: 5.9, y: LANE } };

    function unitView(i) {
      var u = units[i], isNow = u === nowUnit;
      return { i: i, num: i + 1, short: u.title, count: u.locked ? Math.max(u.count, 1) : u.items.length, locked: u.locked, titles: u.items.map(function (it) { return it.title; }),
        doneAt: function (k) { return !!(u.items[k] && u.items[k].done); }, now: isNow, wait: u.items.some(khit.isWaiting), color: UCOL[i % UCOL.length], compact: !isNow };
    }
    function pieces() {
      var p = [];
      units.slice(start, start + PAGE).forEach(function (u, s) { p.push(shelf(unitView(start + s), s)); });
      p.push(board((path.news || []).length || 0), win(), sofa(), counter(), desk(waitingWork), plant(6.45, 0.55), plant(0.55, 6.45));
      return p;
    }
    function drawScene() {
      var ps = pieces().sort(function (a, b) { return a.d - b.d; });
      svg.innerHTML = shell() + '<g class="liblayer">' + ps.map(function (q) { return '<g data-d="' + q.d + '">' + q.svg + '</g>'; }).join('') + '</g>';
      if (me) { svg.querySelector('.liblayer').appendChild(me); place(); }
    }
    function buildMe() {
      var t = document.createElementNS(NS, 'svg');
      try { t.innerHTML = '<g class="libme" style="pointer-events:none">' + av(cfg) + tagSvg(cfg.name) + '</g>'; }
      catch (e) { cfg = Object.assign({}, DEF); t.innerHTML = '<g class="libme" style="pointer-events:none">' + av(cfg) + tagSvg(cfg.name) + '</g>'; }
      if (me && me.parentNode) me.parentNode.removeChild(me);
      me = t.firstChild;
      ['flip', 'legL', 'legR', 'armL', 'armR', 'bob'].forEach(function (k) { parts[k] = me.querySelector('.' + k); });
      svg.querySelector('.liblayer').appendChild(me);
      place(); pose(0, 0);
    }
    function place() {
      var l = svg.querySelector('.liblayer'); if (!l || !me) return;
      if (!isFinite(pos.x) || !isFinite(pos.y)) pos = { x: 3.5, y: 2.6 };
      lastPos[id] = { x: pos.x, y: pos.y };
      var p = P(pos.x, pos.y, 0), d = pos.x + pos.y;
      me.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ') scale(.62)');
      me.setAttribute('data-d', d);
      var ref = null, ks = l.children;
      for (var i = 0; i < ks.length; i++) { if (ks[i] === me) continue; if (+ks[i].getAttribute('data-d') > d) { ref = ks[i]; break; } }
      if (ref !== me.nextSibling) l.insertBefore(me, ref);
    }
    function pose(a, b) {
      if (!parts.legL) return;
      parts.legL.setAttribute('transform', 'rotate(' + a + ' -7 -26)'); parts.legR.setAttribute('transform', 'rotate(' + (-a) + ' 7 -26)');
      parts.armL.setAttribute('transform', 'rotate(' + (-a * .8) + ' -25 -60)'); parts.armR.setAttribute('transform', 'rotate(' + (a * .8) + ' 25 -60)');
      parts.bob.setAttribute('transform', 'translate(0 ' + b + ')'); parts.flip.setAttribute('transform', face < 0 ? 'scale(-1 1)' : '');
    }

    /* ---------- เดินบนกริด ---------- */
    function zone(p) { return p.z || (p.y < 4.7 ? 'A' : 'B'); }
    function nearest(a, x) { return a.reduce(function (m, c) { return Math.abs(c - x) < Math.abs(m - x) ? c : m; }, a[0]); }
    function pathTo(a, b) {
      var A = zone(a), B = zone(b);
      if (A === 'A' && B === 'A') return [b];
      if (A === 'B' && B === 'B') return [{ x: a.x, y: LANE }, { x: b.x, y: LANE }, b];
      if (A === 'A') { var cx = nearest([1.9, 4.95], a.x); return [{ x: cx, y: a.y }, { x: cx, y: LANE }, { x: b.x, y: LANE }, b]; }
      var c2 = nearest([1.9, 4.95], b.x); return [{ x: a.x, y: LANE }, { x: c2, y: LANE }, { x: c2, y: b.y }, b];
    }
    function tick(t) {
      if (!root.isConnected) { raf = 0; return; }
      var dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; // เวลาของเฟรมแรกอาจน้อยกว่าตอนกดเล็กน้อย ห้ามติดลบ
      if (route.length) {
        var q = route[0], dx = q.x - pos.x, dy = q.y - pos.y, d = Math.hypot(dx, dy), st = SPEED * dt;
        if (d <= st || d < 1e-6) { pos.x = q.x; pos.y = q.y; route.shift(); } else { pos.x += dx / d * st; pos.y += dy / d * st; if (Math.abs(dx - dy) > .04) face = (dx - dy) > 0 ? 1 : -1; }
        phase += dt * 13;
      }
      if (walking && !route.length) { walking = false; arriveT = 0; var cb = onArrive; onArrive = null; if (cb) cb(); }
      var a = 0, b = 0;
      if (walking) { var s = Math.floor(phase / 1.2) % 4; a = [-18, 0, 18, 0][s]; b = [-3, 0, -3, 0][s]; }
      else if (arriveT < .4) { arriveT += dt; b = -Math.sin(Math.PI * Math.min(1, arriveT / .4)) * 8; }
      if (!walking || t - lastDraw >= 100) { lastDraw = t; pose(a, b); place(); }
      if (walking || arriveT < .4) raf = requestAnimationFrame(tick); else { raf = 0; pose(0, 0); place(); }
    }
    function walk(to, cb) {
      route = pathTo(pos, to); onArrive = cb || null; walking = true;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    function clampPt(gx, gy) {
      gx = Math.max(.6, Math.min(6.4, gx));
      if (gy >= 4.7) return { x: Math.max(1.6, Math.min(6.4, gx)), y: LANE };
      gy = Math.max(.9, Math.min(4.5, gy));
      if (gx < 1.4 && gy > 3.6) gy = 3.6;
      return { x: gx, y: gy };
    }

    /* ---------- แผงรายละเอียดใต้ห้อง ---------- */
    function locate(it) {
      for (var i = 0; i < units.length; i++) { var k = units[i].items.indexOf(it); if (k >= 0) return { i: i, k: k }; }
      return null;
    }
    // แถวรายการ: บทเรียนเปิดอ่านในห้อง ส่วนใบงานและแบบทดสอบเปิดหน้าของมันเอง
    function inlineRow(it, dest) {
      var row = khit.itemRow(id, it), at = locate(it);
      if (at) row.onclick = function (e) {
        e.preventDefault();
        if (at.i < start || at.i >= start + PAGE) jump(Math.floor(at.i / PAGE) * PAGE);
        if (dest) walk(dest, function () { show({ t: 'item', i: at.i, k: at.k }); }); else pickBook(at.i, at.k);
      };
      return row;
    }
    // รายการของหน่วยแบบเดียวกับมุมมองรายการ: เส้นไทม์ไลน์ ไอคอนสถานะ ข้อความความคืบหน้า
    function unitTimeline(i, active) {
      var u = units[i], waits = u.complete && u.items.some(khit.isWaiting), line = el('div', 'timeline');
      var box = el('details', 'tl-unit' + (waits ? ' checking' : u.complete ? ' passed' : '')), top = el('summary', 'unit'), who = el('div', 'who');
      var meta = !u.count ? 'ยังไม่มีรายการ' : waits ? 'ส่งครบแล้ว รอครูตรวจ' : u.done === u.count ? 'เสร็จครบ ' + u.count + ' รายการ' : 'เสร็จ ' + u.done + ' จาก ' + u.count + ' รายการ';
      if (u.due && !u.complete) meta += ' · ส่งภายใน ' + khit.thaiDate(u.due) + (u.late ? ' (เกินกำหนดแล้ว)' : '');
      who.append(el('p', 'mut', meta));
      top.append(waits ? khit.hourglass() : u.complete ? khit.tick() : el('span', 'num ' + (u === nowUnit ? 'now' : ''), String(i + 1)), who);
      top.onclick = function (e) { e.preventDefault(); };
      box.open = true; box.append(top);
      var list = el('div', 'list');
      u.items.forEach(function (it) {
        var row = inlineRow(it); row.classList.add('tl-item'); if (it === active) row.classList.add('active');
        row.prepend(khit.isWaiting(it) ? khit.hourglass('mini') : it.done ? khit.tick('mini') : el('span', 'dot'));
        list.append(row);
      });
      box.append(list); line.append(box);
      return line;
    }
    function rows(list, empty, dest) {
      var box = el('div', 'list');
      if (!list.length) box.append(el('p', 'mut', empty));
      list.forEach(function (it) { box.append(inlineRow(it, dest)); });
      return box;
    }
    var itemBody = null;
    function show(v) {
      itemBody = null;
      view = v;
      var nodes = [];
      if (v.t === 'idle') {
        nodes.push(el('h2', '', 'เดินเลือกอ่านเองได้เลย'), el('p', 'mut', 'แตะชั้นหนังสือหรือเล่มใดก็ได้ ตัวละครจะเดินไปหยิบให้ เปิดอ่านแล้วนับว่าเรียนแล้ว'));
      } else if (v.t === 'shelf') {
        var u = units[v.i];
        nodes.push(el('h2', '', 'หน่วย ' + (v.i + 1) + ': ' + u.title));
        if (u.locked) nodes.push(el('p', 'mut', 'ชั้นนี้ยังล็อกอยู่ เปิดเมื่อเรียนหน่วยก่อนหน้าครบ'));
        else nodes.push(u.items.length ? unitTimeline(v.i) : el('p', 'mut', 'ยังไม่มีรายการ'));
      } else if (v.t === 'item') {
        var iu = units[v.i], it = iu.items[v.k];
        if (!it) return show({ t: 'shelf', i: v.i });
        // การ์ดหน่วยเป็นสารบัญ (เลือกรายการอื่นได้ตลอด) แล้วเนื้อหาของรายการที่เปิดอยู่ใต้สารบัญ
        v.tl = unitTimeline(v.i, it);
        var act = el('div', 'libact'), foot = el('div', 'stack'), body = el('div', 'stack libitem');
        nodes.push(el('h2', '', 'หน่วย ' + (v.i + 1) + ': ' + iu.title), v.tl);
        itemBody = body;
        if (it.kind === 'work') {
          // ใบงานและแบบทดสอบทำในห้องได้เลย ไม่เปลี่ยนหน้า (ข้อสอบเต็มจอเหมือนเดิม)
          var host = el('div', 'stack libwork'); body.append(host);
          setTimeout(function () { if (view === v) khit.showStudentWork(id, it.refId, host); }, 0);
        } else {
          khit.lessonCore(it).forEach(function (n) { body.append(n); });
          var nx = nextOf(v.i, v.k), nextBtn = null;
          if (nx) { nextBtn = el('button', 'btn', 'ไปต่อ: ' + nx.item.title); nextBtn.type = 'button'; nextBtn.onclick = function () { openNext(nx); }; }
          var drawFoot = function (saved) {
            var ns = saved ? [khit.chip(['บันทึกว่าเรียนแล้ว', 'ok'])] : [];
            act.replaceChildren.apply(act, nextBtn ? [nextBtn] : []);
            foot.replaceChildren.apply(foot, ns);
          };
          drawFoot(it.done);
          body.append(foot, act);
          markItem(it, v, drawFoot);
        }
      } else if (v.t === 'board') {
        nodes.push(el('h2', '', 'ประกาศ'));
        if (!(path.news || []).length) nodes.push(el('p', 'mut', 'ยังไม่มีประกาศ'));
        (path.news || []).forEach(function (a) { nodes.push(khit.newsCard(a, 'ประกาศในวิชา')); });
      } else if (v.t === 'sofa') {
        nodes.push(el('h2', '', 'นัดหมาย'), rows(lives, 'ยังไม่มีนัดหมาย', DEST.sofa));
      } else if (v.t === 'desk') {
        nodes.push(el('h2', '', 'ใบงานและแบบทดสอบ'), rows(works, 'ยังไม่มีใบงาน', DEST.desk));
      } else if (v.t === 'counter') {
        nodes.push(el('h2', '', 'ถามครู'));
        if (!works.length) nodes.push(el('p', 'mut', 'ยังไม่มีใบงานให้ถามครู'));
        else {
          // ข้อความในระบบเป็นรายงาน : เลือกงานแล้วพิมพ์ถามได้ที่นี่เลย
          var wi = v.w == null ? Math.max(0, works.findIndex(function (x) { return !x.done; })) : v.w, w = works[wi];
          var sel = el('select', 'libsel'); sel.setAttribute('aria-label', 'เลือกงานที่จะถามครู');
          works.forEach(function (x, n) { var o = el('option', '', x.title); o.value = String(n); if (n === wi) o.selected = true; sel.append(o); });
          sel.onchange = function () { show({ t: 'counter', w: +sel.value }); };
          nodes.push(el('p', 'mut', 'เลือกงานที่อยากถาม แล้วพิมพ์ข้อความถึงครูได้เลย'), sel);
          if (khit.chatCard) nodes.push(khit.chatCard({ me: 'student', heading: 'ข้อความถึงครู', hint: 'ถามครูเรื่องงานนี้ (ไม่เกิน 500 ตัวอักษร)',
            load: function () { return khit.api('myMessages', { courseId: id, workId: w.refId }); },
            send: function (t) { return khit.api('askTeacher', { courseId: id, workId: w.refId, text: t }); } }));
        }
      }
      panel.replaceChildren.apply(panel, nodes);
      // เนื้อหารายการอยู่การ์ดแยก ; จอกว้างจะอยู่คอลัมน์ขวาสุด จอแคบอยู่ใต้การ์ดหน่วย
      if (itemBody) { itemCard.classList.remove('empty'); itemCard.replaceChildren(itemBody); }
      else emptyItem();
    }
    // วาดสารบัญของหน่วยที่เปิดอยู่ใหม่ให้เครื่องหมายถูกตรงกับข้อมูลล่าสุด โดยไม่แตะเนื้อหาด้านล่าง
    function retl() {
      drawDone();
      if (view.t !== 'item' || !view.tl || !view.tl.isConnected || !units[view.i]) return;
      var cur = units[view.i].items[view.k], nt = unitTimeline(view.i, cur);
      view.tl.replaceWith(nt); view.tl = nt;
    }
    function refreshPath() {
      if (khit.dropPathCache) khit.dropPathCache(id);
      return khit.api('myPath', { courseId: id }).then(function (p) {
        if (!p.ok || !root.isConnected) return;
        path = p; sync();
        var nn = khit.currentUnit(p); nowUnit = nn ? nn.unit : null;
        drawScene(); drawPager(); retl();
      });
    }
    function onWorkChanged() { if (!root.isConnected) return window.removeEventListener('khit-work-changed', onWorkChanged); refreshPath(); }
    window.addEventListener('khit-work-changed', onWorkChanged);
    function nextOf(i, k) {
      var all = [];
      units.forEach(function (u, ui) { u.items.forEach(function (x, xk) { all.push({ i: ui, k: xk, item: x }); }); });
      for (var n = 0; n < all.length; n++) if (all[n].i === i && all[n].k === k) return all[n + 1] || null;
      return null;
    }
    function openNext(nx) {
      var pg = Math.floor(nx.i / PAGE) * PAGE;
      if (pg !== start) jump(pg);
      pickBook(nx.i, nx.k);
    }
    // เปิดอ่านในห้องแล้วนับว่าเรียนแล้ว เหมือนหน้าบทเรียนเดิม ; โหลดข้อมูลใหม่เพราะอาจปลดล็อกหน่วยถัดไป
    function markItem(it, v, drawFoot) {
      if (it.done) return;
      var tag = it.itemId; if (markedNow === tag) return; markedNow = tag;
      khit.api('mark', { courseId: id, itemId: it.itemId }).then(function (r) {
        if (!r.ok) { markedNow = ''; return khit.toast(r.error, true); }
        if (khit.dropPathCache) khit.dropPathCache(id);
        return khit.api('myPath', { courseId: id }).then(function (p) {
          if (!p.ok || !root.isConnected) return;
          var cur = it.itemId;
          path = p; sync(); nowUnit = units.indexOf(nowUnit) >= 0 ? nowUnit : null;
          var nn = khit.currentUnit(p); nowUnit = nn ? nn.unit : null;
          drawScene(); drawPager(); retl();
          if (view.t === 'item' && units[view.i] && units[view.i].items[view.k] && units[view.i].items[view.k].itemId === cur) drawFoot(true);
        });
      });
    }
    function goTo(key) {
      var dest = key.indexOf('shelf:') === 0 ? { x: SHX[(+key.split(':')[1]) - start] + 0.9, y: 1.1 } : DEST[key];
      if (!dest) return;
      walk(dest, function () { show(key.indexOf('shelf:') === 0 ? { t: 'shelf', i: +key.split(':')[1] } : { t: key }); });
    }
    function pickBook(i, k) {
      var u = units[i];
      if (u.locked) return goTo('shelf:' + i);
      var it = u.items[k]; if (!it) return;
      walk({ x: SHX[i - start] + 0.9, y: 1.1 }, function () { show({ t: 'item', i: i, k: k }); });
    }

    /* ---------- เลื่อนหน้าและสารบัญ ---------- */
    function drawPager() {
      if (total <= PAGE) { pager.replaceChildren(); tocBox.replaceChildren(); tocBox.hidden = true; return; }
      var prev = el('button', 'btn line small', '‹'), next = el('button', 'btn line small', '›'), end = Math.min(total, start + PAGE);
      prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'หน่วยก่อนหน้า'); next.setAttribute('aria-label', 'หน่วยถัดไป');
      prev.disabled = start <= 0; next.disabled = end >= total;
      prev.onclick = function () { jump(start - PAGE); }; next.onclick = function () { jump(start + PAGE); };
      var span = el('span', 'mut', 'หน่วย ' + (start + 1) + (end > start + 1 ? '–' + end : '') + ' จาก ' + total);
      var wrap = el('div', 'libnav'); wrap.append(prev, next);
      pager.replaceChildren(span, wrap);
      tocBox.hidden = false;
      var sum = el('summary', '', 'สารบัญหน่วย'), list = el('div', 'timeline');
      units.forEach(function (u, i) {
        var waits = u.complete && u.items.some(khit.isWaiting), cur = u === nowUnit;
        var box = el('details', 'tl-unit' + (waits ? ' checking' : u.complete ? ' passed' : '') + (u.locked ? ' locked' : '')), top = el('summary', 'unit'), who = el('div', 'who');
        var meta = u.locked ? 'เปิดเมื่อเรียนหน่วยก่อนหน้าครบ' : !u.count ? 'ยังไม่มีรายการ'
          : waits ? 'ส่งครบแล้ว รอครูตรวจ' : u.done === u.count ? 'เสร็จครบ ' + u.count + ' รายการ' : 'เสร็จ ' + u.done + ' จาก ' + u.count + ' รายการ';
        who.append(el('b', '', u.title), el('p', 'mut', meta));
        top.append(waits ? khit.hourglass() : u.complete ? khit.tick() : el('span', 'num ' + (cur ? 'now' : ''), String(i + 1)), who);
        top.onclick = function (e) { e.preventDefault(); jump(Math.floor(i / PAGE) * PAGE); tocBox.open = false; };
        box.append(top); list.append(box);
      });
      tocBox.replaceChildren(sum, list);
    }
    function jump(s) { start = Math.max(0, Math.min(s, Math.floor((total - 1) / PAGE) * PAGE)); pos = { x: 3.5, y: 2.6 }; route = []; walking = false; drawScene(); drawPager(); show({ t: 'idle' }); }

    /* ---------- ปรับตัวละคร (เก็บในเครื่องนี้เท่านั้น) ---------- */
    function openCustomizer() {
      var dlg = el('dialog', 'libdlg'), form = el('div', 'stack'), prev = document.createElementNS(NS, 'svg'), opts = el('div', 'stack');
      var draft = Object.assign({}, cfg);
      prev.setAttribute('viewBox', '-42 -128 84 136'); prev.setAttribute('width', '96'); prev.setAttribute('height', '156'); prev.setAttribute('aria-hidden', 'true');
      function sw(name, arr, key) {
        var g = el('div', 'libgrp'), row = el('div', 'libopts');
        g.append(el('b', '', name));
        arr.forEach(function (c, i) {
          var b = el('button', 'libsw'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', name + ' ' + (i + 1)); b.setAttribute('aria-pressed', String(draft[key] === c));
          b.onclick = function () { draft[key] = c; draw(); }; row.append(b);
        });
        g.append(row); return g;
      }
      function ch(name, labels, key) {
        var g = el('div', 'libgrp'), row = el('div', 'libopts');
        g.append(el('b', '', name));
        labels.forEach(function (l, i) {
          var b = el('button', 'btn small ' + (draft[key] === i ? '' : 'line'), l); b.type = 'button'; b.setAttribute('aria-pressed', String(draft[key] === i));
          b.onclick = function () { draft[key] = i; draw(); }; row.append(b);
        });
        g.append(row); return g;
      }
      function draw() {
        prev.innerHTML = av(draft);
        var nm = el('label', 'field', 'ชื่อบนป้าย'), inp = el('input'); inp.maxLength = 10; inp.value = draft.name;
        inp.oninput = function () { draft.name = inp.value.trim() || 'ฉัน'; };
        nm.append(inp);
        opts.replaceChildren(nm, sw('สีผิว', SK, 'skin'), ch('ทรงผม', ['สั้น', 'บ็อบ', 'มวย', 'หยิก'], 'hair'), sw('สีผม', HC, 'hairColor'), sw('สีเสื้อ', SC, 'shirt'),
          ch('แว่น', ['ไม่ใส่', 'ใส่'], 'glasses'), ch('หมวก', ['ไม่ใส่', 'แก๊ป', 'ไหมพรม'], 'hat'), ch('หน้าตา', ['ยิ้ม', 'ดีใจ', 'ชิล'], 'face'));
      }
      var ok = el('button', 'btn', 'เสร็จแล้ว'), cancel = el('button', 'btn line', 'ยกเลิก'), acts = el('div', 'acts');
      ok.type = cancel.type = 'button';
      ok.onclick = function () { cfg = Object.assign({}, draft); save('khit_avatar', cfg); buildMe(); dlg.close(); };
      cancel.onclick = function () { dlg.close(); };
      dlg.addEventListener('close', function () { dlg.remove(); });
      acts.append(ok, cancel);
      var pv = el('div', 'libpv'); pv.append(prev);
      form.append(el('h2', '', 'ปรับตัวละครของฉัน'), pv, opts, acts);
      dlg.append(form); draw(); document.body.append(dlg); dlg.showModal();
    }

    /* ---------- เหตุการณ์ ---------- */
    svg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]');
      if (b) { var p = b.getAttribute('data-book').split(':'); return pickBook(+p[0], +p[1]); }
      var g = e.target.closest('[data-go]');
      if (g) return goTo(g.getAttribute('data-go'));
      var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, k = vb.width / r.width;
      var sx = (e.clientX - r.left) * k + vb.x, sy = (e.clientY - r.top) * k + vb.y;
      var gx = ((sx - OX) / HW + (sy - OY) / HH) / 2, gy = ((sy - OY) / HH - (sx - OX) / HW) / 2;
      if (gx > 0 && gx < N && gy > 0 && gy < N) walk(clampPt(gx, gy));
    });
    svg.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[tabindex]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });

    drawScene(); buildMe(); drawPager(); show({ t: 'idle' });
    return root;
  }

  khit.library = { render: render };
})();
