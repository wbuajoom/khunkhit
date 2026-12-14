// คุณคิด — ส่วนที่ใช้ร่วมกัน: เรียกหลังบ้าน, เข้าสู่ระบบ Google, ข้อความแจ้งเตือน
(function () {
  var KEY = 'khit_token';   // โดเมน github.io ใช้ร่วมกับคุณคาบ จึงต้องใช้ชื่อคีย์แยก
  var cfg = window.KHIT;
  var store = {
    get: function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set: function (v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} }
  };
  var $ = function (id) { return document.getElementById(id); };

  function api(action, body) {
    return fetch(cfg.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(Object.assign({ action: action, token: store.get() }, body || {}))
    }).then(function (r) { return r.json(); })
      .then(function (r) {
        if (r.error === 'Unknown action') r.error = 'หลังบ้านยังไม่ได้อัปเดต (ต้อง Deploy เวอร์ชันใหม่ใน Apps Script)';
        return r;
      })
      .catch(function () { return { ok: false, error: 'เชื่อมต่อไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่' }; });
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
khit.kinds = { video: 'วิดีโอ', reading: 'เอกสาร', link: 'ลิงก์', live: 'เรียนสด', note: 'ข้อความ' };
khit.months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
// '2026-12-20 19:00' -> '20 ธ.ค. 2569 เวลา 19:00 น.'
khit.thaiWhen = function (s) {
  var m = /^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)$/.exec(s || '');
  return m ? +m[3] + ' ' + khit.months[m[2] - 1] + ' ' + (+m[1] + 543) + ' เวลา ' + m[4] + ' น.' : '';
};
