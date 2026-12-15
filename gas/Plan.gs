// แผนการเรียนรายคน: วันเริ่ม/สิ้นสุดของนักเรียนแต่ละคน และกำหนดส่งที่คิดจากจำนวนสัปดาห์ของหน่วย

// 'YYYY-MM-DD' ที่เป็นวันจริง ไม่ใช่คืนค่าว่าง
function plan_date_(v) { return content_when_(String(v || '') + ' 00:00').slice(0, 10); }
function plan_ms_(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); }
function plan_addDays_(d, n) { return new Date(plan_ms_(d) + n * DAY_MS).toISOString().slice(0, 10); }
function plan_today_() { return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); } // เวลาไทย
function plan_min_(d, cap) { return cap && d > cap ? cap : d; }
function plan_int_(v, max) {
  const n = Number(v);
  return v !== '' && v !== null && isFinite(n) && n > 0 && n <= max ? Math.round(n) : 0;
}

// แผนของนักเรียนหนึ่งคน ; ไม่ได้กำหนดวันเริ่ม = null (ใช้กำหนดส่งของงานตามเดิม)
// หน่วยเรียงต่อกันตามลำดับ นับเฉพาะหน่วยที่เผยแพร่และกำหนดจำนวนสัปดาห์ไว้
function plan_for_(enrollment, units) {
  const start = enrollment ? plan_date_(enrollment.startDate) : '';
  if (!start) return null;
  // กำหนดส่งและวันสิ้นสุดไม่เกินวันจบภาคเรียนของวิชา
  const term = term_ofCourse_(enrollment.courseId);
  const cap = term && start <= term.end ? term.end : '';
  let end = plan_date_(enrollment.endDate);
  if (cap && end > cap) end = cap;
  const map = {};
  let used = 0, hours = 0;
  units.filter(u => content_true_(u.published)).forEach(u => {
    hours += Number(u.hours) || 0;
    const weeks = plan_int_(u.weeks, 52);
    if (!weeks) return;
    const from = plan_addDays_(start, used * 7);
    let due = plan_addDays_(start, (used + weeks) * 7 - 1);
    if (end && due > end) due = end;
    if (cap && due > cap) due = cap;
    map[u.unitId] = { start: from, due: due, fromWeek: used + 1, toWeek: used + weeks };
    used += weeks;
  });
  const total = end ? Math.max(1, Math.ceil((plan_ms_(end) - plan_ms_(start) + DAY_MS) / (7 * DAY_MS))) : used;
  const week = Math.floor((plan_ms_(plan_today_()) - plan_ms_(start)) / (7 * DAY_MS)) + 1;
  return {
    startDate: start, endDate: end || (used ? plan_min_(plan_addDays_(start, used * 7 - 1), cap) : ''),
    week: Math.max(0, total ? Math.min(week, total) : week), weeks: total, hours: hours, units: map
  };
}

// กำหนดส่งของงานสำหรับนักเรียนคนนี้ {workId: 'YYYY-MM-DD 23:59'} เฉพาะงานที่อยู่ในหน่วยที่มีช่วงเวลา
function plan_dues_(plan, items) {
  const out = {};
  if (plan) items.forEach(i => {
    if (i.kind === 'work' && plan.units[i.unitId]) out[i.refId] = plan.units[i.unitId].due + ' 23:59';
  });
  return out;
}

function plan_enrollment_(courseId, email) {
  return db_rows_('Enrollments').find(e => e.courseId === courseId && String(e.email) === email && e.status === 'approved');
}

function plan_workDues_(courseId, email) {
  return plan_dues_(plan_for_(plan_enrollment_(courseId, email), content_units_(courseId)), content_items_(courseId));
}

// ครูกำหนดแผน: ส่งวันเริ่มว่าง = ลบแผน
function plan_set_(body, user) {
  const start = body.startDate ? plan_date_(body.startDate) : '';
  const end = body.startDate && body.endDate ? plan_date_(body.endDate) : '';
  if (body.startDate && !start) return { ok: false, error: 'เลือกวันเริ่มให้ถูกต้อง' };
  if (body.startDate && body.endDate && !end) return { ok: false, error: 'เลือกวันสิ้นสุดให้ถูกต้อง' };
  if (end && end < start) return { ok: false, error: 'วันสิ้นสุดต้องไม่ก่อนวันเริ่ม' };
  return content_edit_(body, user, c => {
    const e = db_rows_('Enrollments').find(r => r.enrollId === body.enrollId && r.courseId === c.courseId && r.status === 'approved');
    if (!e) return { ok: false, error: 'ไม่พบนักเรียนในห้องนี้' };
    const term = term_parse_(c.term);
    if (term && (start > term.end || end > term.end)) return { ok: false, error: 'เกินวันจบภาคเรียน (' + term_thai_(term.end) + ')' };
    e.startDate = start; e.endDate = end; e.updatedAt = Date.now();
    db_update_('Enrollments', e._row, e);
    return { ok: true };
  });
}
