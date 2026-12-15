// นักเรียน: งานที่ส่งไม่สำเร็จเพราะอินเทอร์เน็ต เก็บไว้ในเครื่องแล้วส่งให้อัตโนมัติเมื่อกลับมาออนไลน์
(function () {
  var PREFIX = 'khit_pending_', MAX_BYTES = 3500000;
  function me() { return khit.user ? khit.user.email : ''; }
  function keyOf(workId) { return PREFIX + me() + '_' + workId; }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function all() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX + me() + '_') === 0) { var v = read(k); if (v && v.body) out.push({ key: k, v: v }); }
      }
    } catch (e) {}
    return out;
  }

  khit.pending = {
    // เก็บคำสั่งส่งงานไว้ ; คืน true ถ้าเก็บได้
    save: function (title, body) {
      var text = JSON.stringify({ title: title, at: Date.now(), body: body });
      if (text.length > MAX_BYTES) return false;
      try { localStorage.setItem(keyOf(body.workId), text); return true; } catch (e) { return false; }
    },
    has: function (workId) { return !!read(keyOf(workId)); },
    clear: function (workId) { try { localStorage.removeItem(keyOf(workId)); } catch (e) {} },
    count: function () { return all().length; },
    busy: false,
    // ส่งงานที่ค้างทีละชิ้น ; คืน Promise จำนวนที่ส่งสำเร็จ
    flush: function () {
      if (khit.pending.busy || !me()) return Promise.resolve(0);
      var list = all();
      if (!list.length) return Promise.resolve(0);
      khit.pending.busy = true;
      var done = 0;
      return list.reduce(function (p, item) {
        return p.then(function () {
          return khit.api('submit', item.v.body).then(function (r) {
            if (r.ok || (!r.offline && r.error)) {
              // สำเร็จ หรือระบบปฏิเสธ (เช่น ครูให้คะแนนแล้ว) ไม่ต้องเก็บต่อ
              try { localStorage.removeItem(item.key); } catch (e) {}
              if (r.ok) { done++; khit.toast('ส่งงานที่ค้างแล้ว: ' + item.v.title); window.dispatchEvent(new CustomEvent('khit-pending-sent', { detail: item.v.body.workId })); }
              else khit.toast('งานที่ค้างส่งไม่ได้: ' + item.v.title + ' (' + r.error + ')', true);
            }
          });
        });
      }, Promise.resolve()).then(function () { khit.pending.busy = false; return done; }, function () { khit.pending.busy = false; return done; });
    }
  };

  window.addEventListener('online', function () { khit.pending.flush(); });
})();
