// นักเรียนขอเลื่อนกำหนดส่งเอง ครูอนุมัติหรือไม่อนุมัติ ; อนุมัติแล้วกำหนดส่งของนักเรียนคนนั้นเปลี่ยนทุกจุดที่คิดกำหนดส่ง
const EXT_REASON_MAX = 200;

// {อีเมล: {workId: 'YYYY-MM-DD'}} เฉพาะที่อนุมัติแล้ว (ถ้าอนุมัติหลายครั้งใช้วันที่ไกลสุด)
function extend_map_(courseId) {
  const out = {};
  db_rows_('Extensions').filter(x => x.courseId === courseId && x.status === 'approved').forEach(x => {
    const em = String(x.email), d = plan_date_(x.newDue), m = out[em] = out[em] || {};
    if (d && (!m[x.workId] || d > m[x.workId])) m[x.workId] = d;
  });
  return out;
}

function extend_view_(x) {
  return { extId: x.extId, workId: x.workId, status: String(x.status), newDue: plan_date_(x.newDue), reason: String(x.reason) };
}

function extend_request_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  if (!c) return { ok: false, error: 'คุณยังไม่ได้อยู่ในวิชานี้' };
  if (course_locked_(c, user.email)) return { ok: false, error: COURSE_CLOSED };
  const newDue = plan_date_(body.newDue), reason = String(body.reason || '').replace(/\s+/g, ' ').trim();
  if (!newDue) return { ok: false, error: 'เลือกวันที่ขอเลื่อนให้ถูกต้อง' };
  if (reason.length < 3) return { ok: false, error: 'บอกเหตุผลสั้น ๆ ไม่ต้องใส่เรื่องส่วนตัว' };
  if (reason.length > EXT_REASON_MAX) return { ok: false, error: 'เหตุผลยาวเกิน ' + EXT_REASON_MAX + ' ตัวอักษร' };
  return db_lock_(() => {
    const w = work_list_(c.courseId).find(r => r.workId === body.workId && content_true_(r.published) && r.mode !== 'manual');
    if (!w || content_hiddenWorks_(c, user.email)[w.workId]) return { ok: false, error: 'ไม่พบงานนี้' };
    const sub = db_rows_('Submissions').find(s => s.workId === w.workId && String(s.email) === user.email);
    if (sub && (sub.status === 'submitted' || work_hasScore_(sub))) return { ok: false, error: 'ส่งงานนี้แล้ว ไม่ต้องขอเลื่อน' };
    const due = plan_workDues_(c.courseId, user.email)[w.workId];
    if (!due) return { ok: false, error: 'งานนี้ไม่มีกำหนดส่ง' };
    if (newDue <= due.slice(0, 10)) return { ok: false, error: 'วันที่ขอต้องหลังกำหนดส่งปัจจุบัน (' + term_thai_(due.slice(0, 10)) + ')' };
    const e = plan_enrollment_(c.courseId, user.email), term = term_info_(c.term);
    const limit = [term && term.end, e && plan_date_(e.endDate)].filter(Boolean).sort()[0];
    if (limit && newDue > limit) return { ok: false, error: 'เลื่อนได้ไม่เกินวันสิ้นสุดการเรียน (' + term_thai_(limit) + ')' };
    const mine = db_rows_('Extensions').filter(x => x.workId === w.workId && String(x.email) === user.email);
    if (mine.some(x => x.status === 'pending')) return { ok: false, error: 'มีคำขอที่รอครูตอบอยู่แล้ว' };
    const data = { extId: admin_id_('ext'), courseId: c.courseId, workId: w.workId, email: user.email, newDue: newDue, reason: reason,
      status: 'pending', decidedBy: '', createdAt: Date.now(), decidedAt: '' };
    db_insert_('Extensions', data);
    return { ok: true, ext: extend_view_(data) };
  });
}

function extend_decide_(body, user) {
  return content_edit_(body, user, c => {
    const x = db_rows_('Extensions').find(r => r.extId === body.extId && r.courseId === c.courseId);
    if (!x || x.status !== 'pending') return { ok: false, error: 'ไม่พบคำขอนี้หรือตอบไปแล้ว' };
    x.status = body.approve === true ? 'approved' : 'rejected';
    x.decidedBy = user.email; x.decidedAt = Date.now();
    db_update_('Extensions', x._row, x);
    mail_extend_(c, x, db_rows_('Works').find(w => w.workId === x.workId));
    return { ok: true };
  });
}

// คำขอที่รอตอบของวิชาเหล่านี้ (หน้าแรกครู)
function extend_pending_(courses) {
  const ids = {};
  courses.forEach(c => { ids[c.courseId] = c; });
  const dues = {};
  return db_rows_('Extensions').filter(x => x.status === 'pending' && ids[x.courseId]).map(x => {
    const c = ids[x.courseId], w = db_rows_('Works').find(r => r.workId === x.workId);
    const e = plan_enrollment_(x.courseId, String(x.email));
    if (!w || !e) return null;
    const key = x.courseId + '|' + x.email;
    dues[key] = dues[key] || plan_workDues_(x.courseId, String(x.email));
    return { extId: x.extId, courseId: c.courseId, courseTitle: String(c.title), color: String(c.color), name: String(e.name),
      classRoom: String(e.classRoom), title: String(w.title), oldDue: String(dues[key][w.workId] || w.dueAt).slice(0, 10),
      newDue: plan_date_(x.newDue), reason: String(x.reason) };
  }).filter(Boolean);
}

// ครูกำหนดช่วงพักแผนรายคน: กำหนดส่งหลังวันเริ่มพักเลื่อนไปเท่าจำนวนวันที่พัก ไม่เก็บเหตุผล
function plan_pause_(body, user) {
  const from = body.pauseStart ? plan_date_(body.pauseStart) : '', to = body.pauseStart && body.pauseEnd ? plan_date_(body.pauseEnd) : '';
  if (body.pauseStart && (!from || !to)) return { ok: false, error: 'เลือกวันเริ่มพักและวันสิ้นสุดให้ครบ' };
  if (from && to < from) return { ok: false, error: 'วันสิ้นสุดต้องไม่ก่อนวันเริ่มพัก' };
  if (from && (plan_ms_(to) - plan_ms_(from)) / DAY_MS + 1 > 180) return { ok: false, error: 'พักได้ไม่เกิน 180 วัน' };
  return content_edit_(body, user, c => {
    const e = db_rows_('Enrollments').find(r => r.enrollId === body.enrollId && r.courseId === c.courseId && r.status === 'approved');
    if (!e) return { ok: false, error: 'ไม่พบนักเรียนในห้องนี้' };
    if (course_isClosed_(c)) return { ok: false, error: 'วิชาปิดแล้ว' };
    e.pauseStart = from; e.pauseEnd = to; e.updatedAt = Date.now();
    db_update_('Enrollments', e._row, e);
    return { ok: true };
  });
}
