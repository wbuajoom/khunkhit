// วิชา/ห้อง รหัสเชิญ การลงทะเบียน และการอนุมัติ
// สิทธิ์: คำสั่งครูตรวจ isTeacher ใน Code.gs แล้วตรวจความเป็นเจ้าของวิชาที่นี่อีกชั้น

const COURSE_COLORS = ['#0F766E', '#BE185D', '#0369A1', '#4338CA'];
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function course_text_(v, max) {
  return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}
function course_normCode_(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function course_isOpen_(c) { return String(c.open).toLowerCase() !== 'false'; }

function course_newCode_(used) {
  let code;
  do {
    const hex = Utilities.getUuid().replace(/-/g, '');
    code = '';
    for (let i = 0; i < 8; i++) code += CODE_CHARS[parseInt(hex.substr(i * 2, 2), 16) % CODE_CHARS.length];
  } while (used.indexOf(code) >= 0);
  return code;
}

function course_isClosed_(c) { return !!String(c.closedAt || ''); }
// ปิดวิชาแล้วส่งงานหรือเริ่มทำแบบทดสอบไม่ได้ ยกเว้นคนที่ติด ร
// ปิดรับงาน: วิชาที่ปิดแล้ว หรือประกาศผลแล้ว ; คนที่ติด ร ยังส่งงานแก้ได้ (ครูต้องยกเลิกประกาศก่อนให้คะแนนใหม่)
function course_locked_(c, email) {
  if (!course_isClosed_(c) && !result_locked_(c)) return false;
  return !db_rows_('Enrollments').some(e => e.courseId === c.courseId && String(e.email) === email && e.override === 'ร');
}
const COURSE_CLOSED = 'วิชานี้ปิดแล้ว หรือประกาศผลแล้ว จึงส่งงานไม่ได้ (ถ้าติด ร ติดต่อครู)';

function course_view_(c) {
  const term = term_info_(c.term);
  return {
    closed: course_isClosed_(c), termEnded: !!term && term.end < plan_today_(),
    courseId: c.courseId, title: String(c.title), code: String(c.code), term: String(c.term),
    rooms: String(c.rooms), description: String(c.description), color: String(c.color),
    teacherName: String(c.teacherName), chat: content_true_(c.chat)
  };
}

function course_findByCode_(code) {
  code = course_normCode_(code);
  if (code.length !== 8) return null;
  return db_rows_('Courses').find(c => String(c.joinCode) === code) || null;
}

// เปิดจากลิงก์เชิญก่อนล็อกอิน: บอกแค่ชื่อวิชาและชื่อครู
function course_invite_(body) {
  const c = course_findByCode_(body.code);
  if (!c || !course_isOpen_(c)) return { ok: false, error: 'ไม่พบห้องนี้ หรือครูปิดรับแล้ว' };
  return { ok: true, course: { title: String(c.title), teacherName: String(c.teacherName), color: String(c.color) } };
}

// ---------- ครู ----------

function course_own_(courseId, user) {
  const c = db_rows_('Courses').find(r => r.courseId === courseId);
  return c && String(c.ownerEmail) === user.email ? c : null;
}

function course_teacherList_(user) {
  const all = db_rows_('Enrollments');
  return {
    ok: true,
    pendingNews: user.isAdmin ? db_rows_('Announcements').filter(a => a.scope === 'system' && a.status === 'pending').length : 0,
    courses: db_rows_('Courses').filter(c => String(c.ownerEmail) === user.email).map(c => {
      const mine = all.filter(e => e.courseId === c.courseId);
      return Object.assign(course_view_(c), {
        students: mine.filter(e => e.status === 'approved').length,
        pending: mine.filter(e => e.status === 'pending').length,
        extPending: db_rows_('Extensions').filter(x => x.courseId === c.courseId && x.status === 'pending').length
      });
    })
  };
}

function course_create_(body, user) {
  const title = course_text_(body.title, 120);
  if (!title) return { ok: false, error: 'ใส่ชื่อวิชา' };
  return db_lock_(() => {
    const now = Date.now();
    const courseId = admin_id_('crs');
    db_insert_('Courses', {
      courseId: courseId, ownerEmail: user.email, teacherName: course_text_(user.name, 120), title: title,
      code: course_text_(body.code, 20), term: course_text_(body.term, 20), rooms: course_text_(body.rooms, 80),
      description: course_text_(body.description, 500),
      color: COURSE_COLORS.indexOf(body.color) >= 0 ? body.color : COURSE_COLORS[0],
      joinCode: course_newCode_(db_rows_('Courses').map(c => String(c.joinCode))),
      open: true, approval: 'manual', createdAt: now, updatedAt: now
    });
    return { ok: true, courseId: courseId };
  });
}

function course_close_(body, user) {
  return content_edit_(body, user, c => {
    c.closedAt = body.closed === true ? Date.now() : '';
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true, course: course_view_(c) };
  });
}

function course_room_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const list = db_rows_('Enrollments').filter(e => e.courseId === c.courseId && (e.status === 'pending' || e.status === 'approved'));
  const term = term_info_(c.term);
  return {
    ok: true,
    term: term,
    course: Object.assign(course_view_(c), { joinCode: String(c.joinCode), open: course_isOpen_(c), approval: String(c.approval) }),
    students: list.map(e => ({
      enrollId: e.enrollId, email: String(e.email), studentId: String(e.studentId), name: String(e.name),
      classRoom: String(e.classRoom), number: String(e.number), status: String(e.status),
      startDate: plan_date_(e.startDate), endDate: plan_date_(e.endDate), pauseStart: plan_date_(e.pauseStart), pauseEnd: plan_date_(e.pauseEnd),
      late: !!term && !!term.regEnd && e.status === 'pending' && new Date(Number(e.updatedAt) + 7 * 3600000).toISOString().slice(0, 10) > term.regEnd,
      duplicate: list.some(o => o.enrollId !== e.enrollId && String(o.studentId) === String(e.studentId))
    }))
  };
}

function course_setRoom_(body, user) {
  return db_lock_(() => {
    const c = course_own_(body.courseId, user);
    if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
    if (typeof body.open === 'boolean') c.open = body.open;
    if (body.approval === 'manual' || body.approval === 'auto') c.approval = body.approval;
    if (typeof body.chat === 'boolean') c.chat = body.chat;
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true };
  });
}

// decision: approved | rejected (คำขอที่รออยู่) หรือ removed (นักเรียนในห้อง)
function course_decide_(body, user) {
  const from = { approved: 'pending', rejected: 'pending', removed: 'approved' }[body.decision];
  if (!from) return { ok: false, error: 'คำสั่งไม่ถูกต้อง' };
  return db_lock_(() => {
    const e = db_rows_('Enrollments').find(r => r.enrollId === body.enrollId);
    if (!e || !course_own_(e.courseId, user)) return { ok: false, error: 'ไม่พบคำขอนี้' };
    if (e.status !== from) return { ok: false, error: 'รายการนี้เปลี่ยนไปแล้ว กรุณาโหลดใหม่' };
    e.status = body.decision; e.updatedAt = Date.now(); e.decidedBy = user.email;
    db_update_('Enrollments', e._row, e);
    mail_enroll_(course_own_(e.courseId, user), e, body.decision);
    return { ok: true };
  });
}

// ---------- นักเรียน ----------

function course_mine_(user) {
  const courses = db_rows_('Courses');
  return {
    ok: true,
    enrollments: db_rows_('Enrollments')
      .filter(e => String(e.email) === user.email && e.status !== 'removed')
      .map(e => {
        const c = courses.find(r => r.courseId === e.courseId);
        return c && {
          progress: e.status === 'approved' ? course_progress_(c, user.email) : null,
          status: String(e.status), studentId: String(e.studentId), name: String(e.name), createdAt: Number(e.createdAt) || 0,
          classRoom: String(e.classRoom), number: String(e.number), course: course_view_(c)
        };
      }).filter(Boolean)
  };
}

// ความก้าวหน้าของนักเรียนในวิชาหนึ่ง สำหรับการ์ดหน้าแรก
function course_progress_(c, email) {
  const p = content_path_(c, email);
  // waiting: มีใบงานที่ส่งแล้วแต่ครูยังไม่ตรวจ
  const waiting = p.units.some(u => u.items.some(i => !!i.sub && i.sub.status === 'submitted'));
  return { percent: p.percent, complete: p.complete, waiting: waiting, late: p.units.some(u => u.late) };
}

// นักเรียนแก้ข้อมูลที่กรอกผิดได้ขณะรออนุมัติ (ไม่มีการถอนวิชา: เป็นการศึกษาขั้นพื้นฐาน)
function course_editEnroll_(body, user) {
  const studentId = course_text_(body.studentId, 10), name = course_text_(body.name, 120);
  const classRoom = course_text_(body.classRoom, 20), number = course_text_(body.number, 3);
  if (!/^\d{5}$/.test(studentId)) return { ok: false, error: 'เลขประจำตัวต้องเป็นตัวเลข 5 หลัก' };
  if (!name || !classRoom) return { ok: false, error: 'ใส่ชื่อ นามสกุล และชั้น/ห้อง' };
  if (!/^\d{1,3}$/.test(number)) return { ok: false, error: 'ใส่เลขที่เป็นตัวเลข' };
  return db_lock_(() => {
    const rows = db_rows_('Enrollments');
    const e = rows.find(r => r.courseId === body.courseId && String(r.email) === user.email);
    if (!e) return { ok: false, error: 'ไม่พบการลงทะเบียน' };
    if (e.status !== 'pending') return { ok: false, error: 'แก้ข้อมูลได้เฉพาะคำขอที่ยังรออนุมัติ ถ้าครูอนุมัติแล้วให้แจ้งครู' };
    if (rows.some(r => String(r.studentId) === studentId && String(r.email) !== user.email && (r.status === 'approved' || r.status === 'pending'))) {
      return { ok: false, error: 'เลขประจำตัวนี้มีผู้ใช้อยู่แล้ว ให้ครูตรวจสอบ' };
    }
    Object.assign(e, { studentId: studentId, name: name, classRoom: classRoom, number: number, updatedAt: Date.now() });
    db_update_('Enrollments', e._row, e);
    return { ok: true };
  });
}

function course_join_(body, user) {
  if (!auth_domainOk_(user.email.split('@')[1])) return { ok: false, error: 'ลงทะเบียนได้เฉพาะอีเมลโรงเรียน' };
  const studentId = course_text_(body.studentId, 10);
  const name = course_text_(body.name, 120);
  const classRoom = course_text_(body.classRoom, 20);
  const number = course_text_(body.number, 3);
  if (!/^\d{5}$/.test(studentId)) return { ok: false, error: 'เลขประจำตัวต้องเป็นตัวเลข 5 หลัก' };
  if (!name || !classRoom) return { ok: false, error: 'ใส่ชื่อ นามสกุล และชั้น/ห้อง' };
  if (!/^\d{1,3}$/.test(number)) return { ok: false, error: 'ใส่เลขที่เป็นตัวเลข' };
  return db_lock_(() => {
    const c = course_findByCode_(body.code);
    if (!c || !course_isOpen_(c)) return { ok: false, error: 'รหัสห้องไม่ถูกต้อง หรือครูปิดรับแล้ว' };
    const rows = db_rows_('Enrollments');
    const old = rows.find(e => e.courseId === c.courseId && String(e.email) === user.email);
    if (old && old.status === 'approved') return { ok: true, status: 'approved' };
    // ช่วงลงทะเบียน: ก่อนเปิดรับหรือจบเทอมแล้วสมัครไม่ได้ ; หลังปิดรับสมัครได้แต่ครูต้องอนุมัติเอง
    const term = term_info_(c.term), today = plan_today_();
    if (course_isClosed_(c)) return { ok: false, error: 'วิชานี้ปิดแล้ว' };
    if (term && today > term.end) return { ok: false, error: 'ภาคเรียน ' + term.key + ' จบแล้ว' };
    if (term && term.regStart && today < term.regStart) return { ok: false, error: 'เปิดรับลงทะเบียนวันที่ ' + term_thai_(term.regStart) };
    const late = !!term && !!term.regEnd && today > term.regEnd;
    // เลขประจำตัวที่อีเมลอื่นใช้อยู่ หรือคนที่เคยถูกปฏิเสธ/นำออก ต้องให้ครูตรวจเองเสมอ
    const taken = rows.some(e => String(e.studentId) === studentId && String(e.email) !== user.email &&
      (e.status === 'approved' || e.status === 'pending'));
    const seenBefore = old && old.status !== 'pending';
    const status = c.approval === 'auto' && !taken && !seenBefore && !late ? 'approved' : 'pending';
    const now = Date.now();
    // คนที่เคยถูกนำออกแล้วสมัครใหม่ ต้องให้ครูกำหนดแผนใหม่
    if (old && old.status !== 'pending') { old.startDate = ''; old.endDate = ''; }
    const data = {
      courseId: c.courseId, email: user.email, studentId: studentId, name: name, classRoom: classRoom,
      number: number, status: status, updatedAt: now, decidedBy: status === 'approved' ? 'auto' : ''
    };
    if (old) db_update_('Enrollments', old._row, Object.assign(old, data));
    else db_insert_('Enrollments', Object.assign({ enrollId: admin_id_('enr'), createdAt: now }, data));
    if (status === 'approved') mail_enroll_(c, { email: user.email, name: name }, 'approved');
    else mail_join_(c, { name: name, classRoom: classRoom, number: number });
    return { ok: true, status: status, late: late };
  });
}
