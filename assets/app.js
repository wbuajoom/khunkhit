// คุณคิด — ส่วนที่ใช้ร่วมกัน: เรียกหลังบ้าน, เข้าสู่ระบบ Google, ข้อความแจ้งเตือน
(function () {
  var KEY = 'khit_token';   // โดเมน github.io ใช้ร่วมกับคุณคาบ จึงต้องใช้ชื่อคีย์แยก
  var cfg = window.KHIT;
  var store = {
    get: function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set: function (v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} }
  };
  var $ = function (id) { return document.getElementById(id); };

  // คำสั่งที่ส่งซ้ำได้โดยไม่สร้างข้อมูลซ้ำ ใช้ลองใหม่เมื่อไม่ได้คำตอบ
  var REPEATABLE = ['login', 'me', 'invite', 'myCourses', 'myResults', 'copySources', 'shareStructure', 'editEnrollment', 'join', 'myPath', 'mark', 'myWorks', 'submit', 'photo',
    'teacherCourses', 'courseRoom', 'setRoom', 'content', 'setSequential', 'works', 'workDetail', 'grade',
    'gradeBook', 'progress', 'setPlan', 'file', 'quizStart', 'quizSave', 'quizLeave', 'quizSubmit', 'quizResult', 'quizControl', 'myNews', 'newsList', 'newsDecide', 'newsDelete', 'saveGradeConfig', 'setOverride', 'courseInfo', 'saveCourseInfo', 'terms', 'saveTerm', 'teacherHome', 'myHome', 'setPause', 'closeCourse', 'regradeQuiz', 'listTeachers'];
  var TRIES = 3;

  // สีประจำวิชาที่เก็บไว้เป็นชุดเดิม (เขียว ชมพู ฟ้า คราม) แสดงเป็นสีชุดเดียวกับห้องสมุด
  var TONE = { '#0F766E': '#1B7F68', '#BE185D': '#B3394A', '#0369A1': '#0B6FB0', '#4338CA': '#6B3F2A' };
  function tone(o) {
    if (!o || typeof o !== 'object') return;
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (k === 'color' && typeof v === 'string' && TONE[v.toUpperCase()]) o[k] = TONE[v.toUpperCase()];
      else if (v && typeof v === 'object') tone(v);
    });
  }

  function api(action, body, attempt) {
    attempt = attempt || 1;
    function again() {
      // รอแบบสุ่ม เพื่อไม่ให้ทั้งห้องยิงซ้ำพร้อมกันอีก
      var ms = attempt * 1500 + Math.random() * 2000;
      return new Promise(function (ok) { setTimeout(ok, ms); }).then(function () { return api(action, body, attempt + 1); });
    }
    return fetch(cfg.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain' },
      keepalive: action === 'quizLeave', // ให้ส่งถึงแม้กำลังปิดหน้า
      body: JSON.stringify(Object.assign({ action: action, token: store.get() }, body || {}))
    }).then(function (r) { return r.json(); })
      .then(function (r) {
        tone(r);
        if (r.busy && attempt < TRIES) return again(); // busy = ยังไม่มีอะไรถูกบันทึก
        if (r.error === 'Unknown action') r.error = 'หลังบ้านยังไม่ได้อัปเดต (ต้อง Deploy เวอร์ชันใหม่ใน Apps Script)';
        return r;
      })
      .catch(function () {
        if (REPEATABLE.indexOf(action) >= 0 && attempt < TRIES) return again();
        return { ok: false, offline: true, error: 'เชื่อมต่อไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่' };
      });
  }

  function toast(msg, isError) {
    var t = $('toast');
    t.textContent = msg; t.className = 'toast' + (isError ? ' err' : ''); t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.hidden = true; }, 3500);
  }

  // สร้าง element โดยใส่ข้อความด้วย textContent เท่านั้น
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // ข้อความสถานะใต้ปุ่มล็อกอิน (ค้างไว้ ไม่หายเองแบบ toast)
  function status(msg, isError) {
    var n = $('status');
    if (!n) { n = el('p', 'mut'); n.id = 'status'; n.setAttribute('role', 'status'); $('gbtn').after(n); }
    n.textContent = msg; n.style.color = isError ? '#B91C1C' : '';
  }

  // ตรวจว่าเรียกหลังบ้านได้จริง ก่อนผู้ใช้กดปุ่ม
  function checkBackend() {
    fetch(cfg.API_URL).then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) throw new Error(); if (!$('status')) status('เชื่อมต่อระบบแล้ว'); })
      .catch(function () { status('เชื่อมต่อหลังบ้านไม่ได้ (ตรวจว่า Deploy ตั้ง Who has access เป็น Anyone)', true); });
  }

  function show(id) {
    ['loading', 'login', 'app'].forEach(function (k) { $(k).hidden = k !== id; });
  }

  function googleButton(onUser) {
    if (!window.google || !google.accounts) { return setTimeout(function () { googleButton(onUser); }, 300); }
    google.accounts.id.initialize({
      client_id: cfg.CLIENT_ID, ux_mode: 'popup',
      callback: function (resp) {
        show('loading');
        api('login', { idToken: resp.credential }).then(function (r) {
          if (!r.ok) { show('login'); return status('เข้าสู่ระบบไม่สำเร็จ: ' + r.error, true); }
          store.set(r.token); show('app'); onUser(r.user);
        });
      }
    });
    google.accounts.id.renderButton($('gbtn'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'th', width: 280 });
  }

  // เปิดหน้า: มี session ใช้ต่อ ไม่มีให้แสดงปุ่มล็อกอิน
  function start(onUser) {
    var login = function () { show('login'); googleButton(onUser); checkBackend(); };
    if (!cfg.API_URL) { show('login'); $('gbtn').textContent = 'ยังไม่ได้ตั้งค่าระบบ (assets/config.js)'; return; }
    if (!store.get()) return login();
    show('loading');
    api('me').then(function (r) {
      if (r.ok) { show('app'); return onUser(r.user); }
      if (r.error === 'Unauthorized') store.set(null); else toast(r.error, true);
      login();
    });
  }

  function logout() {
    api('logout').then(function () { store.set(null); location.href = 'index.html'; });
  }

  // ปุ่มที่ต้องกดสองครั้งก่อนทำ (แทนกล่องยืนยัน)
  function confirmButton(label, sure, onSure) {
    var b = el('button', 'btn line', label), armed;
    b.type = 'button';
    b.onclick = function () {
      if (!armed) {
        armed = setTimeout(function () { armed = null; b.textContent = label; }, 4000);
        b.textContent = sure; return;
      }
      clearTimeout(armed); armed = null; b.textContent = label; onSure(b);
    };
    return b;
  }

  window.khit = { confirmButton: confirmButton, api: api, toast: toast, el: el, start: start, logout: logout, $: $ };
})();

// ---------- ใช้ร่วมกันในหน้าเนื้อหา ----------
khit.kinds = { video: 'วิดีโอ', reading: 'เอกสาร', link: 'ลิงก์', live: 'นัดหมาย', note: 'ข้อความ', work: 'ใบงาน/ภาระงาน' };
// ชื่อชนิดของรายการ (แบบทดสอบเก็บเป็นงานชนิดหนึ่ง)
khit.kindLabel = function (it) { return it.kind === 'work' && it.mode === 'quiz' ? 'แบบทดสอบ' : khit.kinds[it.kind].split('/')[0]; };
khit.months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
// '2026-12-20 19:00' -> '20 ธ.ค. 2569 เวลา 19:00 น.'
khit.thaiWhen = function (s) {
  var m = /^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)$/.exec(s || '');
  return m ? +m[3] + ' ' + khit.months[m[2] - 1] + ' ' + (+m[1] + 543) + ' เวลา ' + m[4] + ' น.' : '';
};

// เลือกวันและเวลาด้วยรายการเลือก คืน {box, value()} ; value เป็น 'YYYY-MM-DD HH:mm'
khit.whenPicker = function (label, value, hour, minute) {
  var el = khit.el;
  var m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(value || '');
  var now = new Date(), y = now.getFullYear();
  var pad = function (n) { return ('0' + n).slice(-2); };
  var box = el('div', 'field wide', label), line = el('div', 'when');
  function select(name, from, to, current, fmt) {
    var s = el('select');
    for (var i = from; i <= to; i++) { var o = el('option', '', fmt ? fmt(i) : String(i)); o.value = String(i); s.append(o); }
    s.value = String(current); s.setAttribute('aria-label', name); line.append(s);
    return s;
  }
  var d = select('วัน', 1, 31, m ? +m[3] : now.getDate());
  var mo = select('เดือน', 1, 12, m ? +m[2] : now.getMonth() + 1, function (i) { return khit.months[i - 1]; });
  var yr = select('ปี พ.ศ.', Math.min(y, m ? +m[1] : y), Math.max(y + 1, m ? +m[1] : y), m ? +m[1] : y, function (i) { return String(i + 543); });
  var h = select('ชั่วโมง', 0, 23, m ? +m[4] : hour, pad);
  var mi = select('นาที', 0, 59, m ? +m[5] : minute, pad);
  box.append(line);
  return { box: box, value: function () { return yr.value + '-' + pad(mo.value) + '-' + pad(d.value) + ' ' + pad(h.value) + ':' + pad(mi.value); } };
};

// '2026-11-01' -> '1 พ.ย. 2569'
khit.thaiDate = function (s) {
  var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || '');
  return m ? +m[3] + ' ' + khit.months[m[2] - 1] + ' ' + (+m[1] + 543) : '';
};
// เลือกเฉพาะวันที่ คืน {box, value()} ; value เป็น 'YYYY-MM-DD'
khit.datePicker = function (label, value) {
  var p = khit.whenPicker(label, value ? value + ' 00:00' : '', 0, 0);
  var s = p.box.querySelectorAll('select');
  s[3].hidden = true; s[4].hidden = true;
  return { box: p.box, value: function () { return p.value().slice(0, 10); } };
};
// วันนี้ตามเวลาไทย 'YYYY-MM-DD'
khit.today = function () { return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); };

khit.link = function (cls, text, href) { var a = khit.el('a', cls, text); a.href = href; return a; };
khit.chip = function (label) { return khit.el('span', 'chip ' + label[1], label[0]); };
khit.bar = function (percent, color) {
  var bar = khit.el('div', 'progress'), fill = khit.el('div');
  if (color) bar.style.setProperty('--c', color);
  fill.style.width = percent + '%'; bar.append(fill);
  return bar;
};
// ตัวอักษรแรกของชื่อในวงกลม และอีเมลในเมนูบัญชี
khit.account = function (user) {
  var name = String(user.name || user.email).replace(/^[เแโใไ]/, '');
  khit.$('avatar').textContent = name.charAt(0).toUpperCase();
  khit.$('who').textContent = user.email;
};

khit.subLabel = function (sub) {
  if (!sub || sub.status === 'none') return ['ยังไม่ส่ง', 'wait'];
  if (sub.status === 'doing') return ['กำลังทำ', 'wait'];
  if (sub.status === 'graded') return ['ตรวจแล้ว', 'ok'];
  if (sub.status === 'returned') return ['ส่งกลับ', 'back'];
  return [sub.isLate ? 'รอตรวจ (ส่งช้า)' : 'รอตรวจ', ''];
};

// โหลดภาพงานผ่านหลังบ้าน (ตรวจสิทธิ์ทุกภาพ)
khit.photos = function (sub) {
  var box = khit.el('div', 'photos');
  for (var i = 0; i < (sub ? sub.photoCount : 0); i++) (function (n) {
    var cell = khit.el('div', 'sk');
    box.append(cell);
    khit.api('photo', { subId: sub.subId, index: n }).then(function (r) {
      if (!r.ok) return cell.replaceWith(khit.el('p', 'mut', r.error));
      var img = khit.el('img');
      img.src = 'data:image/jpeg;base64,' + r.data; img.alt = 'ภาพงานที่ ' + (n + 1);
      cell.replaceWith(img);
    });
  })(i);
  return box;
};
