// นักเรียนเรียน: มุมมอง "ห้องสมุด" ของหน้าวิชา (ห้องมองจากด้านบนเฉียง เดินได้ทั้งสี่ทิศ ชั้นหนังสือ = หน่วย เล่ม = รายการเรียน)
// ใช้ข้อมูล myPath เดิมทั้งหมด ไม่เรียกหลังบ้านเพิ่ม ; ตัวละครเก็บในเครื่องนักเรียนเท่านั้น ; มุมมองรายการเดิมยังเป็นทางสำรองเสมอ
(function () {
  var el = khit.el, link = khit.link;
  var NS = 'http://www.w3.org/2000/svg';
  var PAGE = 3, SHX = [44, 198, 352], START = { x: 300, y: 440 };
  function tx(c) { return String(c).toUpperCase() === '#5CE1E6' ? '#1E1B3A' : '#fff'; } // ตัวอักษรบนสีฟ้าอมเขียวของแบรนด์ใช้สีเข้ม
  var INK = '#1E1B3A', BOOKC = ['#4CB8FF', '#FF7A8A', '#FFC247', '#25A688', '#8B7CFF', '#FF9DAA'], DONEC = '#25A688';
  var UCOL = ['#5CE1E6', '#1B7F68', '#B3394A', '#6B3F2A'];
  var DEF = { name: 'ฉัน', skin: '#F5BC93', hair: 1, hairColor: '#6B3F2A', shirt: '#4338CA', glasses: 0, hat: 0, face: 0 };
  var SK = ['#FFD9B8', '#F5BC93', '#D99A6C', '#B07148', '#7A4A2E'], HC = ['#2B2540', '#6B3F2A', '#C98A3B', '#E8C15A', '#FF7A8A', '#8B7CFF'], SC = ['#4338CA', '#0F766E', '#FF7A8A', '#FFC247', '#4CB8FF', '#7BD34F'];

  /* ---------- เก็บค่าในเครื่อง (ใช้ไม่ได้ก็ข้าม) ---------- */
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ข้าม */ } }
  function myCfg() { var c = load('khit_avatar', {}); return Object.assign({}, DEF, c && typeof c === 'object' ? c : {}); }
  khit.libraryMode = function () { return load('khit_course_view', 'library') === 'list' ? 'list' : 'library'; };
  khit.setLibraryMode = function (m) { save('khit_course_view', m); };

  /* ---------- วาดห้อง (มองจากด้านบนเฉียง ตัวละครเดินได้ทั้งสี่ทิศ) ---------- */
  var FL = 264, FONT = 'Noto Sans Thai,sans-serif';
  var BLOCKS = [[30, 296, 154, 440], [580, 296, 700, 414], [438, 420, 584, 490], [26, 470, 74, 520], [626, 470, 676, 520]];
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
  // ผนังกับพื้นวาดเป็นพื้นหลังเต็มความกว้างหน้าจอ ต่อเนื่องกับห้อง จึงไม่เป็นกรอบ ; ขนาดคำนวณจากความกว้างห้องจริง
  function bindRoomBg(box, svg) {
    var bg = el('div', 'roombg'), fl = el('div', 'roomfloor');
    bg.append(fl); box.prepend(bg);
    function fit() {
      if (!box.isConnected) { if (ro) ro.disconnect(); window.removeEventListener('resize', fit); return; }
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      var u = r.width / 720, de = document.documentElement, top = r.top + (window.pageYOffset || 0), pg = box.closest('main, .page'), up = 0;
      if (pg) {
        var pr = pg.getBoundingClientRect(), pad = parseFloat(getComputedStyle(pg).paddingTop) || 0, an = box.closest('.homeleft') || box, at = an.getBoundingClientRect().top;
        up = Math.max(0, r.top - (at - pr.top <= pad + 1 ? pr.top : at)); // ผนังต่อขึ้นไปครอบทุกอย่างที่อยู่เหนือห้อง (สวิตช์ การ์ดภาคเรียน) ถ้าอยู่บนสุดของหน้าก็ชิดขอบเมนู
      }
      var rest = Math.max(r.height, de.scrollHeight - top) + up; // พื้นไม้ต่อลงไปเป็นพื้นหลังของการ์ดที่เหลือทั้งหน้า
      bg.style.top = (-up) + 'px';
      bg.style.left = (-r.left) + 'px'; bg.style.width = de.clientWidth + 'px'; bg.style.height = rest + 'px';
      bg.style.background = 'linear-gradient(to bottom,#FBE3CF 0 ' + (290 * u + up) + 'px,#A9794A ' + (290 * u + up) + 'px ' + (304 * u + up) + 'px,#C9A06B ' + (304 * u + up) + 'px)';
      fl.style.top = (304 * u + up) + 'px';
      fl.style.background = 'repeating-linear-gradient(to bottom,transparent 0 ' + (36 * u - 2) + 'px,rgba(120,80,30,.22) ' + (36 * u - 2) + 'px ' + 36 * u + 'px,transparent ' + 36 * u + 'px ' + 43 * u + 'px)';
    }
    var ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(document.body);
    window.addEventListener('resize', fit);
    requestAnimationFrame(fit); setTimeout(fit, 400);
  }
  function shell() {
    var s = '<path d="M0 22C120 56 240 12 360 40S600 56 700 30" fill="none" stroke="#6B3F2A" stroke-width="2"/>';
    [[40, 36, '#FFC247'], [110, 46, '#FF7A8A'], [190, 38, '#4CB8FF'], [270, 24, '#5BDDBA'], [360, 40, '#FFC247'], [440, 50, '#FF7A8A'], [520, 52, '#8B7CFF'], [600, 44, '#FFC247'], [670, 30, '#4CB8FF']].forEach(function (b, i) {
      s += '<circle class="libtw" style="animation-delay:' + ((i % 3) * .5) + 's" cx="' + b[0] + '" cy="' + b[1] + '" r="6" fill="' + b[2] + '"/>';
    });
    s += '<circle cx="506" cy="112" r="12" fill="#fff" stroke="#A9794A" stroke-width="3"/><path d="M506 112V104M506 112l6 3" stroke="#5B5878" stroke-width="2" stroke-linecap="round" fill="none"/>';
    s += '<ellipse cx="360" cy="360" rx="170" ry="88" fill="#FFB3C1"/><ellipse cx="360" cy="360" rx="136" ry="66" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 9" opacity=".85"/>';
    return s;
  }
  // ชั้นหนังสือ: u = { i, count, doneAt(k), titles[], locked, now, wait, color, num, short }
  function shelf(u, slot) {
    var x = SHX[slot], lock = u.locked, n = u.count, g = '';
    g += '<rect x="0" y="0" width="140" height="190" rx="8" fill="' + (lock ? '#B9B5CC' : '#B07A4A') + '"/><rect x="8" y="8" width="124" height="174" rx="4" fill="' + (lock ? '#E6E3F0' : '#E9CFAE') + '"/>';
    for (var r = 0; r < 4; r++) g += '<rect x="8" y="' + (64 + r * 38) + '" width="124" height="4" fill="' + (lock ? '#C9C6D9' : '#A9794A') + '"/>';
    var idx = [], doneN = 0, k;
    for (k = 0; k < n; k++) { if (n > 32 && !lock && u.doneAt(k)) doneN++; else idx.push(k); }
    idx = idx.slice(0, 32);
    idx.forEach(function (kk, j) {
      var row = Math.floor(j / 8), col = j % 8, h = 24 + ((kk * 13 + u.i * 5) % 4) * 3, d = !lock && u.doneAt(kk), t = u.titles[kk] || ('เล่ม ' + (kk + 1));
      var bx = 14 + col * 15, by = 30 + row * 38 + 34 - h, col2 = lock ? '#C9C6D9' : (d ? DONEC : BOOKC[(kk + u.i * 2) % 6]);
      g += '<g class="libbook" data-book="' + u.i + ':' + kk + '" tabindex="0" role="button" aria-label="' + esc(t) + (d ? ' เรียนแล้ว' : '') + '">' +
        '<rect x="' + bx + '" y="' + by + '" width="12" height="' + h + '" rx="2" fill="' + col2 + '"/><rect x="' + (bx + 2) + '" y="' + (by + 3) + '" width="8" height="3" fill="#fff" opacity=".55"/>';
      if (d) g += '<circle cx="' + (bx + 6) + '" cy="' + (by + h - 8) + '" r="5" fill="#fff"/><path d="M' + (bx + 3.4) + ' ' + (by + h - 7.6) + 'l1.9 2l3.4 -4.2" fill="none" stroke="#1B7F68" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
      g += '</g>';
    });
    if (doneN) g += '<g style="pointer-events:none"><rect x="14" y="150" width="60" height="22" rx="11" fill="#fff"/><text x="44" y="165" text-anchor="middle" font-size="12" font-weight="700" fill="#1B7F68">เรียนแล้ว ' + doneN + '</text></g>';
    var txt = u.num + ' · ' + u.short; if (txt.length > 15) txt = txt.slice(0, 14) + '…';
    g += '<rect x="8" y="8" width="124" height="22" fill="' + (lock ? '#8A86A3' : u.color) + '" style="pointer-events:none"/><text x="70" y="24" text-anchor="middle" font-family="' + FONT + '" font-weight="700" font-size="13" fill="' + (lock ? '#fff' : tx(u.color)) + '" style="pointer-events:none">' + esc(txt) + '</text>';
    if (lock) g += '<g style="pointer-events:none"><rect x="8" y="30" width="124" height="152" fill="#fff" opacity=".4"/><path d="M62 110v-12a8 8 0 0 1 16 0v12" fill="none" stroke="#5B5878" stroke-width="4" stroke-linecap="round"/><rect x="54" y="98" width="32" height="26" rx="6" fill="#8A86A3"/><circle cx="70" cy="110" r="3" fill="#fff"/></g>';
    if (u.now) g += '<rect x="-3" y="-3" width="146" height="196" rx="10" fill="none" stroke="#0C8F98" stroke-width="3" style="pointer-events:none"/>';
    var fl = '';
    if (u.wait) fl += '<g style="pointer-events:none">' + waitBadge(x + 132, 66) + '</g>';
    if (u.now) fl += '<g style="pointer-events:none"><rect x="' + (x + 42) + '" y="34" width="56" height="22" rx="11" fill="#5CE1E6"/><text x="' + (x + 70) + '" y="49" text-anchor="middle" font-size="12" font-weight="700" fill="#1E1B3A">เรียนอยู่</text></g>';
    return { d: 250 + slot * 0.01, svg: '<g class="libhot" data-go="shelf:' + u.i + '" tabindex="0" role="button" aria-label="' + esc('หน่วยที่ ' + u.num + ' ' + u.short + (lock ? ' ยังล็อกอยู่' : '')) + '"><g transform="translate(' + x + ' 60)">' + g + '</g></g>' + fl };
  }
  function hot(go, name, svg, d) { return { d: d, svg: '<g class="libhot" data-go="' + go + '" tabindex="0" role="button" aria-label="' + esc(name) + '">' + svg + '</g>' }; }
  function board(news) {
    var g = '<g transform="translate(520 62)"><rect width="80" height="150" rx="10" fill="#B07A4A"/><rect x="8" y="8" width="64" height="134" rx="6" fill="#E5B98A"/>' +
      '<rect x="16" y="16" width="40" height="30" rx="2" fill="#FFF3C4" transform="rotate(-3 36 31)"/><rect x="28" y="54" width="38" height="28" rx="2" fill="#FFB3C1" transform="rotate(3 47 68)"/>' +
      '<rect x="16" y="90" width="36" height="22" rx="2" fill="#BFE6FF" transform="rotate(-2 34 101)"/><rect x="30" y="118" width="36" height="18" rx="2" fill="#CDEFE0" transform="rotate(2 48 127)"/>' +
      '<circle cx="36" cy="18" r="3" fill="#E5667F"/><circle cx="47" cy="56" r="3" fill="#4CB8FF"/><circle cx="34" cy="92" r="3" fill="#25A688"/></g>';
    return hot('board', 'ประกาศ', g + label(554, 46, 76, 'ประกาศ', '#B3394A', news ? function (sx, sy, w) { return '<circle cx="' + (sx + w / 2 - 2) + '" cy="' + (sy - 12) + '" r="10" fill="#B3394A"/><text x="' + (sx + w / 2 - 2) + '" y="' + (sy - 7.5) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">' + news + '</text>'; } : null), 174);
  }
  function sofa() {
    var s = '<rect x="36" y="306" width="26" height="120" rx="12" fill="#1B7F68"/><rect x="56" y="312" width="92" height="108" rx="14" fill="#25A688"/><rect x="62" y="320" width="76" height="30" rx="10" fill="#7FE0C6"/><rect x="62" y="355" width="76" height="30" rx="10" fill="#7FE0C6"/><rect x="62" y="390" width="76" height="26" rx="10" fill="#7FE0C6"/>' +
      '<rect x="56" y="298" width="92" height="18" rx="9" fill="#1B7F68"/><rect x="56" y="414" width="92" height="18" rx="9" fill="#1B7F68"/><path d="M90 330h50v14H90z" fill="#FFE1E4" opacity=".9"/>' +
      '<g transform="translate(106 368)"><ellipse rx="22" ry="12" fill="#FFC247"/><circle cx="-16" cy="-8" r="9" fill="#FFC247"/><path d="M-21 -14l2-8 5 5M-12 -14l1-8 6 5" fill="#FFC247"/></g>';
    return hot('sofa', 'นัดหมาย', s + label(92, 286, 82, 'นัดหมาย', '#1B7F68'), 432);
  }
  function counter() {
    var s = '<rect x="592" y="378" width="96" height="30" rx="6" fill="#A9794A"/><rect x="586" y="298" width="108" height="86" rx="10" fill="#C9A06B" stroke="#B07A4A" stroke-width="3"/>' +
      '<path d="M606 372l16-38 30-6" stroke="#8B5E3C" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M644 316h28l-6 18h-16z" fill="#FFC247"/><ellipse class="libpulse" cx="658" cy="344" rx="32" ry="26" fill="#FFE7A3" opacity=".6"/>' +
      '<rect x="606" y="350" width="30" height="20" rx="3" fill="#BFE6FF"/><path d="M621 350v20" stroke="#fff" stroke-width="2"/><rect x="650" y="356" width="30" height="14" rx="7" fill="#5CE1E6"/><text x="665" y="366" text-anchor="middle" font-family="' + FONT + '" font-weight="700" font-size="8" fill="#1E1B3A">ถามครู</text>';
    return hot('counter', 'ถามครู', s + label(640, 286, 80, 'ถามครู', '#B3394A'), 408);
  }
  function desk(wait) {
    var s = '<rect x="420" y="498" width="120" height="30" rx="6" fill="#A9794A"/><rect x="414" y="462" width="132" height="46" rx="10" fill="#C9A06B" stroke="#B07A4A" stroke-width="3"/>' +
      '<rect x="436" y="470" width="36" height="28" rx="2" fill="#fff" transform="rotate(-4 454 484)"/><rect x="442" y="478" width="22" height="2" fill="#BFE6FF" transform="rotate(-4 454 484)"/><rect x="442" y="484" width="18" height="2" fill="#BFE6FF" transform="rotate(-4 454 484)"/>' +
      '<rect x="486" y="472" width="26" height="22" rx="3" fill="#5CE1E6"/><rect x="516" y="474" width="10" height="18" rx="3" fill="#FFC247"/><rect x="518" y="468" width="2" height="8" fill="#B3394A"/><rect x="522" y="466" width="2" height="10" fill="#1B7F68"/>';
    return hot('desk', 'ใบงาน', '<g transform="translate(30 -40)">' + s + label(480, 450, 74, 'ใบงาน', '#0C8F98', wait ? function (sx, sy, w) { return waitBadge(sx + w / 2 + 2, sy - 2); } : null) + '</g>', 488);
  }
  function wardrobe() {
    var s = '<rect x="612" y="62" width="92" height="200" rx="8" fill="#8B5E3C"/><rect x="618" y="70" width="38" height="184" rx="4" fill="#C9A06B"/><rect x="660" y="70" width="38" height="184" rx="4" fill="#C9A06B"/>' +
      '<rect x="622" y="76" width="30" height="172" rx="3" fill="none" stroke="#A9794A" stroke-width="2"/><rect x="664" y="76" width="30" height="172" rx="3" fill="none" stroke="#A9794A" stroke-width="2"/>' +
      '<rect x="646" y="150" width="5" height="22" rx="2.5" fill="#FFC247"/><rect x="665" y="150" width="5" height="22" rx="2.5" fill="#FFC247"/>' +
      '<rect x="618" y="256" width="80" height="6" rx="2" fill="#6B3F2A"/><path d="M652 62l6-9 6 9" fill="none" stroke="#6B3F2A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M644 90l14-9 14 9z" fill="#5CE1E6"/>';
    return hot('wardrobe', 'ห้องแต่งตัว', s + label(662, 46, 90, 'ห้องแต่งตัว', '#0C8F98'), 250.5);
  }
  function plant(x, y) {
    return { d: y + 24, svg: '<g transform="translate(' + x + ' ' + y + ')" style="pointer-events:none"><path d="M0 0h30l-4 24h-22z" fill="#C98A3B"/><path d="M15 0V-60M15 -30q-30-6-34-34M15 -40q26-10 28-40M15 -50q-6-26 8-44" stroke="#25A688" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="-20" cy="-68" rx="16" ry="9" fill="#5BDDBA" transform="rotate(-30 -20 -68)"/><ellipse cx="44" cy="-82" rx="16" ry="9" fill="#5BDDBA" transform="rotate(30 44 -82)"/><ellipse cx="22" cy="-96" rx="14" ry="8" fill="#7FE0C6" transform="rotate(70 22 -96)"/></g>' };
  }
  /* เดินหลบของ: ตารางหยาบ 12 px ; ดูทางตรงก่อน ไม่ได้ค่อยหาทางด้วย A* แล้วดึงเส้นให้ตรงที่สุด */
  var CS = 12, Y0 = 274, GX = 60, GY = 20;
  function free(x, y) {
    if (x < 14 || x > 706 || y < Y0 || y > 504) return false;
    for (var i = 0; i < BLOCKS.length; i++) { var b = BLOCKS[i]; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) return false; }
    return true;
  }
  function sight(a, b) {
    var n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
    for (var i = 1; i <= n; i++) if (!free(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false;
    return true;
  }
  function nearestFree(x, y) {
    if (free(x, y)) return { x: x, y: y };
    for (var r = 6; r < 400; r += 6) for (var a = 0; a < 24; a++) { var px = x + Math.cos(a * Math.PI / 12) * r, py = y + Math.sin(a * Math.PI / 12) * r; if (free(px, py)) return { x: px, y: py }; }
    return { x: START.x, y: START.y };
  }
  function findPath(a, b) {
    if (sight(a, b)) return [b];
    var open = [], g = {}, from = {}, closed = {};
    function cell(p) { return [Math.max(0, Math.min(GX - 1, Math.floor(p.x / CS))), Math.max(0, Math.min(GY - 1, Math.floor((p.y - Y0) / CS)))]; }
    function ctr(c) { return { x: (c[0] + .5) * CS, y: Y0 + (c[1] + .5) * CS }; }
    function key(c) { return c[0] + ',' + c[1]; }
    var s = cell(a), t = cell(b), tk = key(t);
    open.push({ c: s, f: 0 }); g[key(s)] = 0;
    var found = false;
    while (open.length) {
      var bi = 0; for (var i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      var cur = open.splice(bi, 1)[0], ck = key(cur.c);
      if (closed[ck]) continue; closed[ck] = 1;
      if (ck === tk) { found = true; break; }
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        var nc = [cur.c[0] + dx, cur.c[1] + dy]; if (nc[0] < 0 || nc[1] < 0 || nc[0] >= GX || nc[1] >= GY) continue;
        var nk = key(nc); if (closed[nk]) continue;
        var p = ctr(nc); if (!free(p.x, p.y)) continue;
        if (dx && dy && (!free(ctr([cur.c[0] + dx, cur.c[1]]).x, ctr([cur.c[0] + dx, cur.c[1]]).y) || !free(ctr([cur.c[0], cur.c[1] + dy]).x, ctr([cur.c[0], cur.c[1] + dy]).y))) continue;
        var ng = g[ck] + (dx && dy ? 1.41 : 1);
        if (g[nk] == null || ng < g[nk]) { g[nk] = ng; from[nk] = ck; open.push({ c: nc, f: ng + Math.hypot(nc[0] - t[0], nc[1] - t[1]) }); }
      }
    }
    if (!found) return [b];
    var cs = [], k = tk;
    while (k && k !== key(s)) { var q = k.split(','); cs.unshift(ctr([+q[0], +q[1]])); k = from[k]; }
    var pts2 = [a].concat(cs, [b]), out = [], i0 = 0;
    while (i0 < pts2.length - 1) {
      var j = pts2.length - 1; while (j > i0 + 1 && !sight(pts2[i0], pts2[j])) j--;
      out.push(pts2[j]); i0 = j;
    }
    return out;
  }


  /* ---------- ตัวละคร ---------- */
  function av(c, rear) {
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
    if (rear) { eyes = mouth = ''; }
    var gl = !rear && c.glasses ? '<g fill="rgba(255,255,255,.25)" stroke="' + INK + '" stroke-width="2.2"><circle cx="-9" cy="-80" r="8"/><circle cx="9" cy="-80" r="8"/></g><path d="M-1 -80H1M-17 -80L-25 -83M17 -80L25 -83" stroke="' + INK + '" stroke-width="2" fill="none"/>' : '';
    var hat = '';
    if (c.hat === 1) hat = '<path d="M-26 -86C-26 -113 26 -113 26 -86Z" fill="#FF7A8A"/><rect x="4" y="-91" width="32" height="8" rx="4" fill="#E85C70"/>';
    if (c.hat === 2) hat = '<path d="M-26 -84C-26 -118 26 -118 26 -84Z" fill="#FFC247"/><rect x="-28" y="-94" width="56" height="13" rx="6.5" fill="#F0A91E"/><circle cx="0" cy="-119" r="7" fill="#FFD878"/>';
    return '<g class="flip"><ellipse cx="0" cy="3" rx="27" ry="12" fill="#2a2160" opacity=".18"/>' +
      '<g class="legL"><rect x="-13" y="-27" width="12" height="25" rx="6" fill="' + pn + '"/><ellipse cx="-8" cy="-2" rx="9.5" ry="5" fill="#fff"/></g>' +
      '<g class="legR"><rect x="1" y="-27" width="12" height="25" rx="6" fill="' + pn + '"/><ellipse cx="8" cy="-2" rx="9.5" ry="5" fill="#fff"/></g>' +
      '<g class="bob"><g class="armL"><rect x="-31" y="-61" width="12" height="29" rx="6" fill="' + sh + '"/><circle cx="-25" cy="-31" r="6" fill="' + sk + '"/></g>' +
      '<g class="armR"><rect x="19" y="-61" width="12" height="29" rx="6" fill="' + sh + '"/><circle cx="25" cy="-31" r="6" fill="' + sk + '"/></g>' +
      '<rect x="-21" y="-65" width="42" height="45" rx="20" fill="' + sh + '"/>' + back +
      '<circle cx="0" cy="-82" r="25" fill="' + sk + '"/>' +
      (rear ? '<circle cx="0" cy="-82" r="25" fill="' + hr + '"/>' + (c.hair === 2 ? '<circle cx="0" cy="-107" r="11" fill="' + hr + '"/>' : '') : '<circle cx="-16" cy="-71" r="5" fill="#FF8FA3" opacity=".5"/><circle cx="16" cy="-71" r="5" fill="#FF8FA3" opacity=".5"/>' + eyes + mouth + front) + gl + hat + '</g></g>';
  }
  function tagSvg(name) {
    var w = Math.max(64, name.length * 15 + 28);
    return '<g transform="translate(0 -138)"><rect x="' + (-w / 2) + '" y="-18" width="' + w + '" height="28" rx="14" fill="#fff"/><text x="0" y="3" text-anchor="middle" font-size="22" font-weight="700" fill="' + INK + '">' + esc(name) + '</text></g>';
  }

  /* ---------- ปรับตัวละคร (เก็บในเครื่องนี้เท่านั้น) ---------- */
  function openAvatarEditor(cfg0, onSave) {
    var dlg = el('dialog', 'libdlg dressdlg'), form = el('div', 'stack'), prev = document.createElementNS(NS, 'svg'), opts = el('div', 'stack'), tabs = el('div', 'gtabs dresstabs');
    var draft = Object.assign({}, cfg0), tab = 0, rear = false;
    prev.setAttribute('viewBox', '-60 -150 120 166'); prev.setAttribute('class', 'dressav'); prev.setAttribute('aria-hidden', 'true');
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
    var TABS = ['ผม', 'ผิวและหน้า', 'เสื้อ', 'ของใส่', 'ป้ายชื่อ'];
    function draw() {
      prev.innerHTML = av(draft, rear);
      tabs.replaceChildren();
      TABS.forEach(function (t, i) {
        var b = el('button', '', t); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === tab));
        b.onclick = function () { tab = i; draw(); }; tabs.append(b);
      });
      var body;
      if (tab === 0) body = [ch('ทรงผม', ['สั้น', 'บ็อบ', 'มวย', 'หยิก'], 'hair'), sw('สีผม', HC, 'hairColor')];
      else if (tab === 1) body = [sw('สีผิว', SK, 'skin'), ch('หน้าตา', ['ยิ้ม', 'ดีใจ', 'ชิล'], 'face')];
      else if (tab === 2) body = [sw('สีเสื้อ', SC, 'shirt')];
      else if (tab === 3) body = [ch('แว่น', ['ไม่ใส่', 'ใส่'], 'glasses'), ch('หมวก', ['ไม่ใส่', 'แก๊ป', 'ไหมพรม'], 'hat')];
      else {
        var nm = el('label', 'field', 'ชื่อบนป้าย'), inp = el('input'); inp.maxLength = 10; inp.value = draft.name;
        inp.oninput = function () { draft.name = inp.value.trim() || 'ฉัน'; };
        nm.append(inp); body = [nm];
      }
      opts.replaceChildren.apply(opts, body);
    }
    var ok = el('button', 'btn', 'บันทึก'), cancel = el('button', 'btn line', 'ยกเลิก'), acts = el('div', 'acts');
    ok.type = cancel.type = 'button';
    ok.onclick = function () { var out = Object.assign({}, draft); save('khit_avatar', out); onSave(out); dlg.close(); };
    cancel.onclick = function () { dlg.close(); };
    dlg.addEventListener('close', function () { dlg.remove(); });
    acts.append(ok, cancel);
    var stage = el('div', 'dressstage'), turn = el('button', 'btn line small dressturn', 'หมุนดูด้านหลัง');
    turn.type = 'button'; turn.setAttribute('aria-pressed', 'false');
    turn.onclick = function () { rear = !rear; turn.setAttribute('aria-pressed', String(rear)); turn.textContent = rear ? 'หมุนดูด้านหน้า' : 'หมุนดูด้านหลัง'; draw(); };
    stage.append(el('i', 'dressdoor l'), prev, el('i', 'dressdoor r'), turn);
    form.append(el('h2', '', 'ห้องแต่งตัว'), stage, tabs, opts, acts);
    dlg.append(form); draw(); document.body.append(dlg); dlg.showModal();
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
    svg.setAttribute('viewBox', '0 -40 720 560'); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'ห้องสมุดของวิชา แตะชั้นหนังสือหรือสิ่งของเพื่อให้ตัวละครเดินไปหา');
    var me2 = el('button', 'libme-btn', 'ห้องแต่งตัว');
    me2.type = 'button'; me2.onclick = function () { goTo('wardrobe'); };
    roomBox.append(svg, me2); bindRoomBg(roomBox, svg);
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
    var me = null, parts = {}, pos = lastPos[id] ? { x: lastPos[id].x, y: lastPos[id].y } : { x: START.x, y: START.y }, route = [], walking = false, onArrive = null, phase = 0, face = 1, dir = 'f', arriveT = 9, raf = 0, last = 0, lastDraw = 0, view = { t: 'idle' };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches, SPEED = reduce ? 4000 : 170;

    function sync() {
      units = path.units; total = units.length;
      works = flatItems(path).filter(function (it) { return it.kind === 'work'; });
      lives = flatItems(path).filter(function (it) { return it.kind === 'live'; });
      waitingWork = works.some(khit.isWaiting);
    }
    sync();
    var DEST = { wardrobe: { x: 658, y: 278 }, board: { x: 560, y: 286 }, sofa: { x: 178, y: 366 }, counter: { x: 640, y: 434 }, desk: { x: 408, y: 466 } };
    function shelfDest(i) { return { x: SHX[i - start] + 70, y: 288 }; }

    function unitView(i) {
      var u = units[i], isNow = u === nowUnit;
      return { i: i, num: i + 1, short: u.title, count: u.locked ? Math.max(u.count, 1) : u.items.length, locked: u.locked, titles: u.items.map(function (it) { return it.title; }),
        doneAt: function (k) { return !!(u.items[k] && u.items[k].done); }, now: isNow, wait: u.items.some(khit.isWaiting), color: UCOL[i % UCOL.length] };
    }
    function pieces() {
      var p = [];
      units.slice(start, start + PAGE).forEach(function (u, s) { p.push(shelf(unitView(start + s), s)); });
      p.push(board((path.news || []).length || 0), wardrobe(), sofa(), counter(), desk(waitingWork), plant(650, 490), plant(34, 490));
      return p;
    }
    function drawScene() {
      var ps = pieces().sort(function (a, b) { return a.d - b.d; });
      svg.innerHTML = shell() + '<g class="liblayer">' + ps.map(function (q) { return '<g data-d="' + q.d + '">' + q.svg + '</g>'; }).join('') + '</g>';
      if (me) { svg.querySelector('.liblayer').appendChild(me); place(); }
    }
    function buildMe() {
      var t = document.createElementNS(NS, 'svg');
      function mk() { return '<g class="libme" style="pointer-events:none"><g class="vF">' + av(cfg) + '</g><g class="vB" display="none">' + av(cfg, true) + '</g>' + tagSvg(cfg.name) + '</g>'; }
      try { t.innerHTML = mk(); }
      catch (e) { cfg = Object.assign({}, DEF); t.innerHTML = mk(); }
      if (me && me.parentNode) me.parentNode.removeChild(me);
      me = t.firstChild;
      ['flip', 'legL', 'legR', 'armL', 'armR', 'bob'].forEach(function (k) { parts[k] = [].slice.call(me.querySelectorAll('.' + k)); });
      parts.vF = me.querySelector('.vF'); parts.vB = me.querySelector('.vB');
      svg.querySelector('.liblayer').appendChild(me);
      place(); pose(0, 0);
    }
    function place() {
      var l = svg.querySelector('.liblayer'); if (!l || !me) return;
      if (!isFinite(pos.x) || !isFinite(pos.y)) pos = { x: START.x, y: START.y };
      lastPos[id] = { x: pos.x, y: pos.y };
      var sc = .62 + .18 * Math.max(0, Math.min(1, (pos.y - 270) / 280));
      me.setAttribute('transform', 'translate(' + pos.x.toFixed(1) + ' ' + pos.y.toFixed(1) + ') scale(' + sc.toFixed(3) + ')');
      me.setAttribute('data-d', pos.y);
      var ref = null, ks = l.children;
      for (var i = 0; i < ks.length; i++) { if (ks[i] === me) continue; if (+ks[i].getAttribute('data-d') > pos.y) { ref = ks[i]; break; } }
      if (ref !== me.nextSibling) l.insertBefore(me, ref);
    }
    function pose(a, b) {
      if (!parts.legL) return;
      function all(k, f) { parts[k].forEach(f); }
      all('legL', function (g) { g.setAttribute('transform', 'rotate(' + a + ' -7 -26)'); });
      all('legR', function (g) { g.setAttribute('transform', 'rotate(' + (-a) + ' 7 -26)'); });
      all('armL', function (g) { g.setAttribute('transform', 'rotate(' + (-a * .8) + ' -25 -60)'); });
      all('armR', function (g) { g.setAttribute('transform', 'rotate(' + (a * .8) + ' 25 -60)'); });
      all('bob', function (g) { g.setAttribute('transform', 'translate(0 ' + b + ')'); });
      all('flip', function (g) { g.setAttribute('transform', dir === 's' ? 'scale(' + (face < 0 ? -.88 : .88) + ' 1)' : ''); });
      parts.vF.setAttribute('display', dir === 'b' ? 'none' : 'inline'); parts.vB.setAttribute('display', dir === 'b' ? 'inline' : 'none');
    }

    /* ---------- เดินอิสระทั้งสี่ทิศ (หลบโซฟา โต๊ะ ต้นไม้) ---------- */
    function tick(t) {
      if (!root.isConnected) { raf = 0; return; }
      var dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; // เวลาของเฟรมแรกอาจน้อยกว่าตอนกดเล็กน้อย ห้ามติดลบ
      if (route.length) {
        var q = route[0], dx = q.x - pos.x, dy = q.y - pos.y, d = Math.hypot(dx, dy), st = SPEED * dt;
        if (d <= st || d < 1e-6) { pos.x = q.x; pos.y = q.y; route.shift(); } else { pos.x += dx / d * st; pos.y += dy / d * st; if (Math.abs(dx) > Math.abs(dy)) { dir = 's'; face = dx > 0 ? 1 : -1; } else dir = dy < 0 ? 'b' : 'f'; }
        phase += dt * 13;
      }
      if (walking && !route.length) { walking = false; arriveT = 0; dir = 'f'; var cb = onArrive; onArrive = null; if (cb) cb(); }
      var a = 0, b = 0;
      if (walking) { var s = Math.floor(phase / 1.2) % 4; a = [-18, 0, 18, 0][s]; b = [-3, 0, -3, 0][s]; }
      else if (arriveT < .4) { arriveT += dt; b = -Math.sin(Math.PI * Math.min(1, arriveT / .4)) * 8; }
      if (!walking || t - lastDraw >= 100) { lastDraw = t; pose(a, b); place(); }
      if (walking || arriveT < .4) raf = requestAnimationFrame(tick); else { raf = 0; pose(0, 0); place(); }
    }
    function walk(to, cb) {
      route = findPath({ x: pos.x, y: pos.y }, nearestFree(to.x, to.y)); onArrive = cb || null; walking = true;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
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
      var dest = key.indexOf('shelf:') === 0 ? shelfDest(+key.split(':')[1]) : DEST[key];
      if (!dest) return;
      if (key === 'wardrobe') return walk(dest, openCustomizer);
      walk(dest, function () { show(key.indexOf('shelf:') === 0 ? { t: 'shelf', i: +key.split(':')[1] } : { t: key }); });
    }
    function pickBook(i, k) {
      var u = units[i];
      if (u.locked) return goTo('shelf:' + i);
      var it = u.items[k]; if (!it) return;
      walk(shelfDest(i), function () { show({ t: 'item', i: i, k: k }); });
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
    function jump(s) { start = Math.max(0, Math.min(s, Math.floor((total - 1) / PAGE) * PAGE)); route = []; walking = false; drawScene(); drawPager(); show({ t: 'idle' }); }

    function openCustomizer() { openAvatarEditor(cfg, function (c) { cfg = c; buildMe(); }); }

    /* ---------- เหตุการณ์ ---------- */
    svg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]');
      if (b) { var p = b.getAttribute('data-book').split(':'); return pickBook(+p[0], +p[1]); }
      var g = e.target.closest('[data-go]');
      if (g) return goTo(g.getAttribute('data-go'));
      var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, k = vb.width / r.width;
      var sx = (e.clientX - r.left) * k + vb.x, sy = (e.clientY - r.top) * k + vb.y;
      if (sy >= 268 && sy <= 556 && sx >= 0 && sx <= 720) walk({ x: sx, y: sy });
    });
    svg.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[tabindex]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });

    drawScene(); buildMe(); drawPager(); show({ t: 'idle' });
    root.khitGo = goTo;
    return root;
  }


  /* ---------- ตัวละครเดินในห้อง (ใช้กับห้องหน้าแรก) ---------- */
  function makeWalker(svg, key, alive) {
    var pos = lastPos[key] ? { x: lastPos[key].x, y: lastPos[key].y } : { x: START.x, y: START.y };
    var me = null, parts = {}, route = [], walking = false, cb = null, phase = 0, face = 1, dir = 'f', arriveT = 9, raf = 0, last = 0, lastDraw = 0, cfg = myCfg();
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches, SPEED = reduce ? 4000 : 170;
    function place() {
      var l = svg.querySelector('.liblayer'); if (!l || !me) return;
      if (!isFinite(pos.x) || !isFinite(pos.y)) pos = { x: START.x, y: START.y };
      lastPos[key] = { x: pos.x, y: pos.y };
      var sc = .62 + .18 * Math.max(0, Math.min(1, (pos.y - 270) / 280));
      me.setAttribute('transform', 'translate(' + pos.x.toFixed(1) + ' ' + pos.y.toFixed(1) + ') scale(' + sc.toFixed(3) + ')');
      me.setAttribute('data-d', pos.y);
      var ref = null, ks = l.children;
      for (var i = 0; i < ks.length; i++) { if (ks[i] === me) continue; if (+ks[i].getAttribute('data-d') > pos.y) { ref = ks[i]; break; } }
      if (ref !== me.nextSibling) l.insertBefore(me, ref);
    }
    function pose(a, b) {
      if (!parts.legL) return;
      parts.legL.forEach(function (g) { g.setAttribute('transform', 'rotate(' + a + ' -7 -26)'); });
      parts.legR.forEach(function (g) { g.setAttribute('transform', 'rotate(' + (-a) + ' 7 -26)'); });
      parts.armL.forEach(function (g) { g.setAttribute('transform', 'rotate(' + (-a * .8) + ' -25 -60)'); });
      parts.armR.forEach(function (g) { g.setAttribute('transform', 'rotate(' + (a * .8) + ' 25 -60)'); });
      parts.bob.forEach(function (g) { g.setAttribute('transform', 'translate(0 ' + b + ')'); });
      parts.flip.forEach(function (g) { g.setAttribute('transform', dir === 's' ? 'scale(' + (face < 0 ? -.88 : .88) + ' 1)' : ''); });
      parts.vF.setAttribute('display', dir === 'b' ? 'none' : 'inline'); parts.vB.setAttribute('display', dir === 'b' ? 'inline' : 'none');
    }
    function build() {
      cfg = myCfg();
      var t = document.createElementNS(NS, 'svg');
      t.innerHTML = '<g class="libme" style="pointer-events:none"><g class="vF">' + av(cfg) + '</g><g class="vB" display="none">' + av(cfg, true) + '</g>' + tagSvg(cfg.name) + '</g>';
      if (me && me.parentNode) me.parentNode.removeChild(me);
      me = t.firstChild;
      ['flip', 'legL', 'legR', 'armL', 'armR', 'bob'].forEach(function (k) { parts[k] = [].slice.call(me.querySelectorAll('.' + k)); });
      parts.vF = me.querySelector('.vF'); parts.vB = me.querySelector('.vB');
      svg.querySelector('.liblayer').appendChild(me);
      place(); pose(0, 0);
    }
    function tick(t) {
      if (!alive()) { raf = 0; return; }
      var dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t;
      if (route.length) {
        var q = route[0], dx = q.x - pos.x, dy = q.y - pos.y, d = Math.hypot(dx, dy), st = SPEED * dt;
        if (d <= st || d < 1e-6) { pos.x = q.x; pos.y = q.y; route.shift(); } else { pos.x += dx / d * st; pos.y += dy / d * st; if (Math.abs(dx) > Math.abs(dy)) { dir = 's'; face = dx > 0 ? 1 : -1; } else dir = dy < 0 ? 'b' : 'f'; }
        phase += dt * 13;
      }
      if (walking && !route.length) { walking = false; arriveT = 0; dir = 'f'; var f = cb; cb = null; if (f) f(); }
      var a = 0, b = 0;
      if (walking) { var s = Math.floor(phase / 1.2) % 4; a = [-18, 0, 18, 0][s]; b = [-3, 0, -3, 0][s]; }
      else if (arriveT < .4) { arriveT += dt; b = -Math.sin(Math.PI * Math.min(1, arriveT / .4)) * 8; }
      if (!walking || t - lastDraw >= 100) { lastDraw = t; pose(a, b); place(); }
      if (walking || arriveT < .4) raf = requestAnimationFrame(tick); else { raf = 0; pose(0, 0); place(); }
    }
    function walk(to, done) {
      route = findPath({ x: pos.x, y: pos.y }, nearestFree(to.x, to.y)); cb = done || null; walking = true;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    return { build: build, walk: walk, stop: function () { route = []; walking = false; cb = null; } };
  }

  /* ---------- ห้องหน้าแรก: ชั้นหนังสือ = วิชา ---------- */
  var CUBE = ['#4CB8FF', '#FF7A8A', '#FFC247', '#25A688', '#8B7CFF', '#FF9DAA'];
  function courseShelf(c, i, slot) {
    var x = SHX[slot], g = '', pct = Math.max(0, Math.min(100, c.percent || 0)), nb = 16, fill = Math.round(pct / 100 * nb);
    g += '<rect width="140" height="190" rx="8" fill="#B07A4A"/><rect x="8" y="8" width="124" height="174" rx="4" fill="#E9CFAE"/>';
    for (var r = 0; r < 4; r++) g += '<rect x="8" y="' + (64 + r * 38) + '" width="124" height="4" fill="#A9794A"/>';
    for (var k = 0; k < nb; k++) {
      var row = Math.floor(k / 8), col = k % 8, h = 24 + ((k * 13 + i * 5) % 4) * 3, on = k < fill;
      g += '<rect x="' + (14 + col * 15) + '" y="' + (30 + row * 38 + 34 - h) + '" width="12" height="' + h + '" rx="2" fill="' + (on ? CUBE[(k + i) % 6] : '#D9C7A8') + '" style="pointer-events:none"/>';
    }
    g += '<rect x="8" y="8" width="124" height="22" fill="' + esc(c.color) + '"/><text x="70" y="24" text-anchor="middle" font-family="' + FONT + '" font-weight="700" font-size="13" fill="#fff">' + esc(c.courseTitle.length > 14 ? c.courseTitle.slice(0, 13) + '…' : c.courseTitle) + '</text>';
    g += '<rect x="8" y="150" width="60" height="22" rx="11" fill="#fff"/><text x="38" y="165" text-anchor="middle" font-size="12" font-weight="700" fill="#1E1B3A">' + (c.complete ? 'เรียนครบ' : pct + '%') + '</text>';
    var fl = c.waiting ? '<g style="pointer-events:none">' + waitBadge(x + 132, 66) + '</g>' : '';
    return { d: 250 + slot * 0.01, svg: '<g class="libhot" data-go="course:' + i + '" tabindex="0" role="button" aria-label="' + esc('วิชา ' + c.courseTitle + ' เรียนแล้ว ' + pct + ' เปอร์เซ็นต์') + '"><g transform="translate(' + x + ' 60)">' + g + '</g></g>' + fl };
  }

  khit.homeRoom = function (h, news, termCard) {
    var courses = h.courses || [], el2 = el, root = el('section', 'lib homeroom'), key = 'home';
    var stage = el('div', 'stack'), start = 0, view = 'idle';
    var meets = (h.timeline || []).filter(function (x) { return x.type === 'meet'; });
    root.append(stage);

    function enter(i, at) {
      var c = courses[i];
      stage.replaceChildren(el('div', 'sk'));
      khit.lastCourse(c.courseId);
      khit.api('myPath', { courseId: c.courseId }).then(function (p) {
        if (!root.isConnected) return;
        if (!p.ok) { khit.toast(p.error, true); return home(); }
        var back = el('button', 'btn line small', '← ทุกวิชา'); back.type = 'button'; back.onclick = function () { home(); };
        var nodes = [back];
        if (p.units && p.units.length) { var r = khit.library.render(p, c.courseId); nodes.push(r); stage.replaceChildren.apply(stage, nodes); if (at && r.khitGo) r.khitGo(at); }
        else { nodes.push(el('p', 'mut', 'ครูยังไม่ได้เผยแพร่บทเรียนของวิชานี้'), khit.link('btn', 'เปิดหน้าวิชา', '#course/' + c.courseId)); stage.replaceChildren.apply(stage, nodes); }
      });
    }

    function home() {
      var svg = document.createElementNS(NS, 'svg'), box = el('div', 'libroom'), panel = el('div', 'card libpanel'), pager = el('div', 'libpager');
      svg.setAttribute('viewBox', '0 -40 720 560'); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'ห้องรวมทุกวิชา แตะชั้นหนังสือเพื่อเข้าห้องของวิชานั้น');
      var meBtn = el('button', 'libme-btn', 'ห้องแต่งตัว'); meBtn.type = 'button';
      box.append(svg, meBtn); bindRoomBg(box, svg);
      var walker = makeWalker(svg, key, function () { return root.isConnected; });
      var waiting = courses.some(function (c) { return c.waiting; }), nrem = (h.reminders || []).length;
      function draw() {
        var ps = [];
        courses.slice(start, start + PAGE).forEach(function (c, s) { ps.push(courseShelf(c, start + s, s)); });
        var who = (khit.$ && khit.$('hello') ? khit.$('hello').textContent : '') || '';
        if (who.length > 30) who = who.slice(0, 29) + '…';
        ps.push({ d: 0, svg: '<text x="44" y="-4" font-family="' + FONT + '" font-size="28" font-weight="700" fill="' + INK + '" style="pointer-events:none">' + esc(who) + '</text>' });
        ps.push(board((news || []).length), wardrobe(), sofa(), counter(), desk(waiting), plant(650, 490), plant(34, 490));
        ps.sort(function (a, b) { return a.d - b.d; });
        svg.innerHTML = shell() + '<g class="liblayer">' + ps.map(function (q) { return '<g data-d="' + q.d + '">' + q.svg + '</g>'; }).join('') + '</g>';
        walker.build();
        pager.replaceChildren();
        if (courses.length > PAGE) {
          var prev = el('button', 'btn line small', '‹'), next = el('button', 'btn line small', '›'), end = Math.min(courses.length, start + PAGE), nav = el('div', 'libnav');
          prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'วิชาก่อนหน้า'); next.setAttribute('aria-label', 'วิชาถัดไป');
          prev.disabled = start <= 0; next.disabled = end >= courses.length;
          prev.onclick = function () { start -= PAGE; walker.stop(); draw(); }; next.onclick = function () { start += PAGE; walker.stop(); draw(); };
          nav.append(prev, next); pager.append(el('span', 'mut', 'วิชา ' + (start + 1) + (end > start + 1 ? '–' + end : '') + ' จาก ' + courses.length), nav);
        }
      }
      function dotFor(o) {
        var d = el('i', 'cdot'), c = o.color || (courses.filter(function (q) { return q.courseId === o.courseId; })[0] || {}).color || '#0B6FB0';
        d.style.background = c; return d;
      }
      function say(nodes) { panel.replaceChildren.apply(panel, nodes); }
      function rows(list, empty, fn) {
        var b = el('div', 'list'); if (!list.length) b.append(el('p', 'mut', empty)); list.forEach(function (x) { b.append(fn(x)); }); return b;
      }
      function openPanel(k, i) {
        view = k;
        if (k === 'course') {
          var c = courses[i];
          var go = el('button', 'btn', 'เข้าห้องวิชานี้'); go.type = 'button'; go.onclick = function () { enter(i); };
          return say([el('h2', '', c.courseTitle), el('p', 'mut', c.complete ? 'เรียนครบทุกรายการที่เปิดแล้ว' : 'เรียนแล้ว ' + c.percent + '%' + (c.next ? ' · ถัดไป: ' + c.next.title : '')), go]);
        }
        if (k === 'board') return say([el('h2', '', 'ประกาศ')].concat((news || []).length ? news.map(function (a) { return khit.newsCard(a, a.courseTitle ? 'วิชา ' + a.courseTitle : 'ประกาศทั่วไป'); }) : [el('p', 'mut', 'ยังไม่มีประกาศ')]));
        if (k === 'sofa') return say([el('h2', '', 'นัดหมาย'), rows(meets, 'ยังไม่มีนัดหมาย', function (x) {
          var row = khit.link('row', '', '#lesson/' + x.courseId + '/' + x.itemId), w = el('span', 'who'); w.append(el('b', '', x.title), el('p', 'mut', x.courseTitle + ' · ' + khit.thaiDate(x.at.slice(0, 10)) + ' · ' + x.at.slice(11) + ' น.')); row.append(dotFor(x), w); return row; })]);
        if (k === 'desk') return say([el('h2', '', 'เรื่องที่ต้องทำ'), rows(h.reminders || [], 'ไม่มีเรื่องที่ต้องรีบทำ', function (r) {
          var hr = r.workId ? '#work/' + r.courseId + '/' + r.workId : '#course/' + r.courseId, row = khit.link('row', '', hr), w = el('span', 'who');
          w.append(el('b', '', r.title || r.courseTitle), el('p', 'mut', r.courseTitle)); row.append(dotFor(r), w); return row; })]);
        if (k === 'counter') return say([el('h2', '', 'ถามครู'), el('p', 'mut', 'เลือกวิชาที่อยากถาม แล้วเลือกงานและพิมพ์ข้อความถึงครูในห้องของวิชานั้น'), rows(courses, 'ยังไม่มีวิชา', function (c) {
          var b = el('button', 'row'), d = el('i', 'cdot'), w = el('span', 'who');
          b.type = 'button'; d.style.background = c.color;
          w.append(el('b', '', c.courseTitle), el('p', 'mut', c.complete ? 'เรียนครบแล้ว' : 'เรียนแล้ว ' + c.percent + '%'));
          b.append(d, w, el('span', 'mut', '›')); b.onclick = function () { enter(courses.indexOf(c), 'counter'); }; return b; })]);
      }
      var DESTS = { wardrobe: { x: 658, y: 278 }, board: { x: 560, y: 286 }, sofa: { x: 178, y: 366 }, counter: { x: 640, y: 434 }, desk: { x: 408, y: 466 } };
      svg.addEventListener('click', function (e) {
        var g = e.target.closest('[data-go]');
        if (g) {
          var key2 = g.getAttribute('data-go'), p = key2.split(':');
          if (p[0] === 'course') { var ci = +p[1]; return walker.walk({ x: SHX[ci - start] + 70, y: 288 }, function () { openPanel('course', ci); }); }
          if (key2 === 'wardrobe') return walker.walk(DESTS.wardrobe, openDress);
          return walker.walk(DESTS[key2], function () { openPanel(key2); });
        }
        var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, k = vb.width / r.width, sx = (e.clientX - r.left) * k + vb.x, sy = (e.clientY - r.top) * k + vb.y;
        if (sy >= 268 && sy <= 556) walker.walk({ x: sx, y: sy });
      });
      svg.addEventListener('keydown', function (e) {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[tabindex]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      });
      function openDress() { openAvatarEditor(myCfg(), function () { walker.build(); }); }
      meBtn.onclick = function () { walker.walk(DESTS.wardrobe, openDress); };
      draw();
      say([el('h2', '', 'เดินเลือกวิชาได้เลย'), el('p', 'mut', 'แตะชั้นหนังสือของวิชาไหนก็ได้ ตัวละครจะเดินไปที่ชั้น แล้วเข้าห้องของวิชานั้นได้ในหน้านี้')]);
      var main = el('div', 'homemain'); main.append(box); if (termCard) main.append(termCard);
      stage.replaceChildren(main, pager, panel);
    }
    home();
    return root;
  };

  khit.library = { render: render };
})();
