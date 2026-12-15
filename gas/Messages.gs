// ข้อความในงาน: นักเรียนถามครู ครูตอบ (เป็นกรอบเล็ก ๆ ต่องานต่อคน ครูเปิดให้ทั้งวิชา)
const MSG_MAX = 500, MSG_PER_DAY = 10, MSG_THREAD_MAX = 100;

function msg_clean_(v) { return String(v === undefined || v === null ? '' : v).replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, MSG_MAX); }
function msg_on_(c) { return content_true_(c.chat); }

function msg_view_(m) { return { msgId: m.msgId, from: String(m.from), text: String(m.text), at: Number(m.createdAt) }; }
function msg_thread_(courseId, workId, email) {
  return db_rows_('Messages').filter(m => m.courseId === courseId && m.workId === workId && String(m.studentEmail) === email)
    .sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
}
function msg_work_(c, workId, email) {
  const w = work_list_(c.courseId).find(r => r.workId === workId && content_true_(r.published));
  if (!w) return null;
  return email && content_hiddenWorks_(c, email)[w.workId] ? null : w;
}

// อ่านข้อความและทำเครื่องหมายว่าอ่านแล้ว (ฝั่งตรงข้ามที่ส่งมา)
function msg_markRead_(list, other) {
  const unread = list.filter(m => String(m.from) === other && m.readAt === '');
  if (!unread.length) return;
  db_lock_(() => unread.forEach(m => { m.readAt = Date.now(); db_update_('Messages', m._row, m); }));
}

function msg_insert_(c, w, email, from, text) {
  return db_lock_(() => {
    const list = msg_thread_(c.courseId, w.workId, email);
    if (list.length >= MSG_THREAD_MAX) return { ok: false, error: 'ข้อความในงานนี้เต็มแล้ว ให้ติดต่อครูโดยตรง' };
    if (from === 'student') {
      const day = Date.now() - 86400000;
      if (list.filter(m => String(m.from) === 'student' && Number(m.createdAt) > day).length >= MSG_PER_DAY) return { ok: false, error: 'วันนี้ส่งข้อความครบ ' + MSG_PER_DAY + ' ข้อความแล้ว พรุ่งนี้ส่งได้อีก' };
    }
    const m = { msgId: admin_id_('msg'), courseId: c.courseId, workId: w.workId, studentEmail: email, from: from, text: text, createdAt: Date.now(), readAt: '' };
    db_insert_('Messages', m);
    return { ok: true, msg: msg_view_(m) };
  });
}

// ---------- นักเรียน ----------
function msg_mine_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  if (!c) return { ok: false, error: 'คุณยังไม่ได้อยู่ในวิชานี้' };
  const w = msg_work_(c, body.workId, user.email);
  if (!w) return { ok: false, error: 'ไม่พบงานนี้' };
  const list = msg_thread_(c.courseId, w.workId, user.email);
  msg_markRead_(list, 'teacher');
  return { ok: true, chat: msg_on_(c), closed: course_locked_(c, user.email), messages: list.map(msg_view_) };
}

function msg_ask_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  if (!c) return { ok: false, error: 'คุณยังไม่ได้อยู่ในวิชานี้' };
  if (!msg_on_(c)) return { ok: false, error: 'ครูยังไม่เปิดให้ส่งข้อความในวิชานี้' };
  if (course_locked_(c, user.email)) return { ok: false, error: COURSE_CLOSED };
  const w = msg_work_(c, body.workId, user.email);
  if (!w) return { ok: false, error: 'ไม่พบงานนี้' };
  const text = msg_clean_(body.text);
  if (!text) return { ok: false, error: 'พิมพ์ข้อความก่อนส่ง' };
  const r = msg_insert_(c, w, user.email, 'student', text);
  if (r.ok) mail_message_(c, w, user.email);
  return r;
}

// ---------- ครู ----------
function msg_enroll_(c, enrollId) {
  return db_rows_('Enrollments').find(e => e.enrollId === enrollId && e.courseId === c.courseId && e.status === 'approved');
}

function msg_thread_teacher_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const e = msg_enroll_(c, body.enrollId), w = msg_work_(c, body.workId, '');
  if (!e || !w) return { ok: false, error: 'ไม่พบนักเรียนหรืองานนี้' };
  const list = msg_thread_(c.courseId, w.workId, String(e.email));
  msg_markRead_(list, 'student');
  return { ok: true, chat: msg_on_(c), student: { name: String(e.name), classRoom: String(e.classRoom), number: String(e.number) }, work: { workId: w.workId, title: String(w.title) }, messages: list.map(msg_view_) };
}

function msg_reply_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const e = msg_enroll_(c, body.enrollId), w = msg_work_(c, body.workId, '');
  if (!e || !w) return { ok: false, error: 'ไม่พบนักเรียนหรืองานนี้' };
  const text = msg_clean_(body.text);
  if (!text) return { ok: false, error: 'พิมพ์ข้อความก่อนส่ง' };
  const r = msg_insert_(c, w, String(e.email), 'teacher', text);
  if (r.ok) mail_reply_(c, w, e, text);
  return r;
}

// ข้อความจากนักเรียนที่ครูยังไม่อ่าน (หน้าแรกครู) รวมเป็นรายการต่องานต่อคน
function msg_unreadForTeacher_(courses) {
  const own = {}; courses.forEach(c => { own[c.courseId] = c; });
  const groups = {};
  db_rows_('Messages').filter(m => own[m.courseId] && String(m.from) === 'student' && m.readAt === '').forEach(m => {
    const k = m.courseId + '|' + m.workId + '|' + m.studentEmail;
    (groups[k] = groups[k] || { m: m, n: 0 }).n++;
  });
  const works = db_rows_('Works'), enr = db_rows_('Enrollments');
  return Object.keys(groups).map(k => {
    const g = groups[k], c = own[g.m.courseId];
    const w = works.find(x => x.workId === g.m.workId), e = enr.find(x => x.courseId === c.courseId && String(x.email) === String(g.m.studentEmail) && x.status === 'approved');
    if (!w || !e) return null;
    return { courseId: c.courseId, courseTitle: String(c.title), color: String(c.color), workId: w.workId, title: String(w.title), enrollId: e.enrollId, name: String(e.name), count: g.n, at: Number(g.m.createdAt) };
  }).filter(Boolean).sort((a, b) => b.at - a.at);
}

// จำนวนข้อความที่ยังไม่อ่านต่องาน ใช้แสดงในรายการงาน
function msg_unreadCounts_(courseId, email, other) {
  const out = {};
  db_rows_('Messages').filter(m => m.courseId === courseId && String(m.studentEmail) === email && String(m.from) === other && m.readAt === '').forEach(m => { out[m.workId] = (out[m.workId] || 0) + 1; });
  return out;
}
