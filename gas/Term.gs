// ภาคเรียนและช่วงลงทะเบียน
// เทอม 1 = 1 เม.ย.–30 ก.ย. ; เทอม 2 = 1 ต.ค.–31 มี.ค. ของปีถัดไป ; สองเทอม = 1 ปีการศึกษา
// วันของเทอมคิดจากชื่อ "2/2569" เป็นค่ามาตรฐาน ; ผู้ดูแลเพิ่มปีการศึกษา แก้วันเริ่ม/จบ และตั้งช่วงรับลงทะเบียนได้ (ชีต Terms)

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

// ข้อมูลเทอม: วันเริ่ม/จบที่ผู้ดูแลตั้งไว้ (custom) ทับค่ามาตรฐาน ; ชื่อเทอมที่พิมพ์แบบอื่น = null (ไม่บังคับช่วงเวลา)
function term_info_(key) {
  const t = term_parse_(key);
  if (!t) return null;
  const row = db_rows_('Terms').find(r => String(r.termKey) === t.key);
  const custom = !!(row && row.start && row.end);
  return {
    key: t.key, custom: custom, hidden: !!row && String(row.hidden) === '1',
    start: custom ? plan_date_(row.start) : t.start, end: custom ? plan_date_(row.end) : t.end,
    regStart: row ? plan_date_(row.regStart) : '', regEnd: row ? plan_date_(row.regEnd) : ''
  };
}
function term_ofCourse_(courseId) {
  const c = db_rows_('Courses').find(r => r.courseId === courseId);
  return c ? term_info_(c.term) : null;
}
function term_thai_(d) { return Number(d.slice(8)) + '/' + Number(d.slice(5, 7)) + '/' + (Number(d.slice(0, 4)) + 543); }

// ถ้าผู้ดูแลเพิ่มปีการศึกษาไว้แล้ว แสดงเฉพาะเทอมที่เพิ่ม ; ถ้ายังไม่เคย ใช้รายการอัตโนมัติ (เทอมก่อน เทอมนี้ และ 2 เทอมถัดไป)
function term_list_(user) {
  const now = term_keyOf_(plan_today_()), p = now.split('/');
  const made = db_rows_('Terms').filter(r => r.start && r.end && term_parse_(String(r.termKey))).map(r => term_info_(String(r.termKey)));
  const byStart = (a, b) => a.start < b.start ? -1 : 1;
  if (made.length) {
    return {
      ok: true, current: now, canEdit: !!user.isAdmin, custom: true,
      terms: made.filter(t => !t.hidden).sort(byStart),
      hidden: user.isAdmin ? made.filter(t => t.hidden).sort(byStart) : []
    };
  }
  const prev = p[0] === '1' ? '2/' + (Number(p[1]) - 1) : '1/' + p[1];
  const keys = [prev, now, term_next_(now), term_next_(term_next_(now))];
  return { ok: true, current: now, canEdit: !!user.isAdmin, custom: false, hidden: [], terms: keys.map(term_info_).sort(byStart) };
}

function term_row_(key) { return db_rows_('Terms').find(r => String(r.termKey) === key); }

// เพิ่มปีการศึกษา = สร้างเทอม 1 และ 2 ด้วยวันมาตรฐาน (แก้ทีหลังได้)
function term_addYear_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const year = Number(body.year);
  if (!(year >= 2500 && year <= 2700) || year !== Math.floor(year)) return { ok: false, error: 'ปีการศึกษาไม่ถูกต้อง (ใส่ปี พ.ศ. เช่น 2570)' };
  return db_lock_(() => {
    let added = 0;
    ['1/' + year, '2/' + year].forEach(key => {
      const t = term_parse_(key), row = term_row_(key);
      const data = { termKey: key, start: t.start, end: t.end, hidden: '', updatedBy: user.email, updatedAt: Date.now() };
      if (!row) { db_insert_('Terms', data); added++; }
      else if (!row.start) { db_update_('Terms', row._row, Object.assign(row, data, { regStart: row.regStart, regEnd: row.regEnd })); added++; }
      else if (String(row.hidden) === '1') { db_update_('Terms', row._row, Object.assign(row, { hidden: '', updatedBy: user.email, updatedAt: Date.now() })); added++; }
    });
    return added ? { ok: true } : { ok: false, error: 'มีปีการศึกษา ' + year + ' แล้ว' };
  });
}

// body: termKey, regStart/regEnd (ว่างได้ทั้งคู่), start/end (เฉพาะเทอมที่เพิ่มเป็นปีการศึกษาแล้ว)
function term_save_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const t = term_parse_(body.termKey);
  if (!t) return { ok: false, error: 'ภาคเรียนไม่ถูกต้อง' };
  return db_lock_(() => {
    const row = term_row_(t.key), custom = !!(row && row.start && row.end);
    let start = custom ? plan_date_(row.start) : '', end = custom ? plan_date_(row.end) : t.end;
    if (body.start !== undefined || body.end !== undefined) {
      if (!custom) return { ok: false, error: 'เพิ่มปีการศึกษาก่อนจึงแก้วันเริ่มและวันจบได้' };
      start = plan_date_(body.start); end = plan_date_(body.end);
      if (!start || !end) return { ok: false, error: 'เลือกวันเปิดเทอมและวันปิดเทอมให้ครบ' };
      if (end < start) return { ok: false, error: 'วันปิดเทอมต้องไม่ก่อนวันเปิดเทอม' };
    }
    const from = body.regStart ? plan_date_(body.regStart) : '', to = body.regEnd ? plan_date_(body.regEnd) : '';
    if ((body.regStart && !from) || (body.regEnd && !to) || (!from) !== (!to)) return { ok: false, error: 'เลือกวันเปิดและวันปิดรับให้ครบ' };
    if (from && to < from) return { ok: false, error: 'วันปิดรับต้องไม่ก่อนวันเปิดรับ' };
    if (to && to > end) return { ok: false, error: 'วันปิดรับต้องไม่หลังวันจบภาคเรียน (' + term_thai_(end) + ')' };
    const data = { termKey: t.key, regStart: from, regEnd: to, updatedBy: user.email, updatedAt: Date.now() };
    if (custom) { data.start = start; data.end = end; }
    if (row) db_update_('Terms', row._row, Object.assign(row, data));
    else db_insert_('Terms', data);
    return { ok: true };
  });
}

// ซ่อนเทอมที่ไม่ใช้ (ไม่ลบข้อมูล) ; ซ่อนไม่ได้ถ้ายังมีวิชาใช้อยู่
function term_hide_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const key = String(body.termKey || '');
  return db_lock_(() => {
    const row = term_row_(key);
    if (!row || !row.start) return { ok: false, error: 'ไม่พบภาคเรียนนี้' };
    if (body.hidden === true && db_rows_('Courses').some(c => String(c.term) === key && !String(c.closedAt || ''))) return { ok: false, error: 'มีวิชาที่ยังไม่ปิดใช้เทอมนี้อยู่ ซ่อนไม่ได้' };
    db_update_('Terms', row._row, Object.assign(row, { hidden: body.hidden === true ? '1' : '', updatedBy: user.email, updatedAt: Date.now() }));
    return { ok: true };
  });
}
