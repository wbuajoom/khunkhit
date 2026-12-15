// ภาคเรียนและช่วงลงทะเบียน
// เทอม 1 = 1 เม.ย.–30 ก.ย. ; เทอม 2 = 1 ต.ค.–31 มี.ค. ของปีถัดไป ; สองเทอม = 1 ปีการศึกษา
// วันของเทอมคิดจากชื่อ "2/2569" ; ที่ผู้ดูแลตั้งได้คือช่วงรับลงทะเบียน (ชีต Terms)

function term_parse_(key) {
  const m = String(key || '').trim().match(/^([12])\/(25\d\d)$/);
  if (!m) return null;
  const y = Number(m[2]) - 543;
  return m[1] === '1'
    ? { key: m[0], start: y + '-04-01', end: y + '-09-30' }
    : { key: m[0], start: y + '-10-01', end: (y + 1) + '-03-31' };
}
function term_keyOf_(date) {
  const y = Number(date.slice(0, 4)) + 543, month = Number(date.slice(5, 7));
  return month >= 4 && month <= 9 ? '1/' + y : '2/' + (month >= 10 ? y : y - 1);
}
function term_next_(key) {
  const p = key.split('/');
  return p[0] === '1' ? '2/' + p[1] : '1/' + (Number(p[1]) + 1);
}

// ข้อมูลเทอมพร้อมช่วงรับ ; ชื่อเทอมที่พิมพ์แบบอื่น = null (ไม่บังคับช่วงเวลา)
function term_info_(key) {
  const t = term_parse_(key);
  if (!t) return null;
  const row = db_rows_('Terms').find(r => String(r.termKey) === t.key);
  return Object.assign(t, { regStart: row ? plan_date_(row.regStart) : '', regEnd: row ? plan_date_(row.regEnd) : '' });
}
function term_ofCourse_(courseId) {
  const c = db_rows_('Courses').find(r => r.courseId === courseId);
  return c ? term_parse_(c.term) : null;
}
function term_thai_(d) { return Number(d.slice(8)) + '/' + Number(d.slice(5, 7)) + '/' + (Number(d.slice(0, 4)) + 543); }

// เทอมก่อนหน้า เทอมนี้ สองเทอมถัดไป และเทอมอื่นที่ตั้งช่วงรับไว้
function term_list_(user) {
  const now = term_keyOf_(plan_today_()), p = now.split('/');
  const prev = p[0] === '1' ? '2/' + (Number(p[1]) - 1) : '1/' + p[1];
  const keys = [prev, now, term_next_(now), term_next_(term_next_(now))];
  db_rows_('Terms').forEach(r => { const k = String(r.termKey); if (term_parse_(k) && keys.indexOf(k) < 0) keys.push(k); });
  return {
    ok: true, current: now, canEdit: !!user.isAdmin,
    terms: keys.map(term_info_).sort((a, b) => a.start < b.start ? -1 : 1)
  };
}

function term_save_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const t = term_parse_(body.termKey);
  if (!t) return { ok: false, error: 'ภาคเรียนไม่ถูกต้อง' };
  const from = body.regStart ? plan_date_(body.regStart) : '', to = body.regEnd ? plan_date_(body.regEnd) : '';
  if ((body.regStart && !from) || (body.regEnd && !to) || (!from) !== (!to)) return { ok: false, error: 'เลือกวันเปิดและวันปิดรับให้ครบ' };
  if (from && to < from) return { ok: false, error: 'วันปิดรับต้องไม่ก่อนวันเปิดรับ' };
  if (to && to > t.end) return { ok: false, error: 'วันปิดรับต้องไม่หลังวันจบภาคเรียน (' + term_thai_(t.end) + ')' };
  return db_lock_(() => {
    const row = db_rows_('Terms').find(r => String(r.termKey) === t.key);
    const data = { termKey: t.key, regStart: from, regEnd: to, updatedBy: user.email, updatedAt: Date.now() };
    if (row) db_update_('Terms', row._row, Object.assign(row, data));
    else db_insert_('Terms', data);
    return { ok: true };
  });
}
