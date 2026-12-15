// แจ้งผลทางอีเมล: ผลการลงทะเบียน คำขอเลื่อนส่ง และผลการเรียนที่ประกาศ
// ระบบเข้าคิวในชีต Outbox แล้วตัวตั้งเวลา (ทุก 5 นาที) ส่งทีละชุด จึงไม่ทำให้ครูรอ และเกินโควตารายวันก็ส่งต่อวันถัดไป
// ส่งถึงเจ้าของอีเมลคนเดียว ไม่มีการส่งซ้ำหาคนอื่น และไม่ใส่รหัสลับในอีเมล
const MAIL_BATCH = 30;
const MAIL_MAX_TRIES = 3;
const MAIL_KEEP_DAYS = 7;
const MAIL_FOOT = '\n\nอีเมลนี้ส่งอัตโนมัติจากระบบ คุณคิด ไม่ต้องตอบกลับ ถ้ามีข้อสงสัยให้สอบถามครูผู้สอน\nเข้าระบบ: ' + APP_URL;

function mail_row_(email, kind, subject, body, foot) {
  return { mailId: admin_id_('mail'), email: String(email).toLowerCase(), kind: kind, subject: 'คุณคิด: ' + subject, body: body + (foot || MAIL_FOOT),
    status: 'queued', tries: 0, createdAt: Date.now(), sentAt: '' };
}
function mail_queue_(email, kind, subject, body) { db_insert_('Outbox', mail_row_(email, kind, subject, body)); }

const MAIL_TEACHER_FOOT = '\n\nอีเมลนี้ส่งอัตโนมัติจากระบบ คุณคิด ไม่ต้องตอบกลับ\nอนุมัติได้ที่: ' + APP_URL.replace('student.html', 'teacher.html');

function mail_name_(e) { return String(e.name || '').trim() || 'นักเรียน'; }
function mail_course_(c) { return String(c.title) + (c.term ? ' (' + c.term + ')' : ''); }

// ผลการลงทะเบียน: approved | rejected | removed
function mail_enroll_(c, e, decision) {
  const head = 'สวัสดี ' + mail_name_(e) + '\n\n', cn = mail_course_(c) + ' ครู' + String(c.teacherName);
  if (decision === 'approved') {
    return mail_queue_(e.email, 'enroll', 'ลงทะเบียนวิชา ' + c.title + ' สำเร็จ', head + 'คุณได้เข้าเรียนวิชา ' + cn + ' แล้ว เปิดระบบเพื่อเริ่มเรียนได้ทันที');
  }
  if (decision === 'rejected') {
    return mail_queue_(e.email, 'enroll', 'ครูยังไม่อนุมัติการลงทะเบียน ' + c.title, head + 'คำขอเข้าเรียนวิชา ' + cn + ' ยังไม่ได้รับการอนุมัติ\nตรวจสอบเลขประจำตัว ชั้น และเลขที่ที่กรอกให้ถูกต้อง แล้วส่งคำขอใหม่ หรือสอบถามครูผู้สอน');
  }
  mail_queue_(e.email, 'enroll', 'คุณถูกนำออกจากวิชา ' + c.title, head + 'ครูนำคุณออกจากวิชา ' + cn + ' หากคิดว่าไม่ถูกต้องให้สอบถามครูผู้สอน');
}

// แจ้งครูเมื่อมีคำขอเข้าเรียนใหม่ : รวมเป็นฉบับเดียวต่อวิชาในรอบที่ยังไม่ส่ง (ลงทะเบียนพร้อมกันหลายคนก็ได้อีเมลเดียว)
function mail_join_(c, student) {
  const pending = db_rows_('Enrollments').filter(e => e.courseId === c.courseId && e.status === 'pending').length;
  const subject = 'คุณคิด: มีนักเรียนรออนุมัติวิชา ' + c.title;
  const body = 'วิชา ' + mail_course_(c) + ' มีนักเรียนรออนุมัติ ' + pending + ' คน\nล่าสุด: ' + String(student.name) + ' ' + String(student.classRoom) + ' เลขที่ ' + String(student.number) + MAIL_TEACHER_FOOT;
  const waiting = db_rows_('Outbox').find(m => m.status === 'queued' && m.kind === 'join' && String(m.email) === String(c.ownerEmail).toLowerCase() && String(m.subject) === subject);
  if (waiting) { waiting.body = body; return db_update_('Outbox', waiting._row, waiting); }
  db_insert_('Outbox', mail_row_(c.ownerEmail, 'join', 'มีนักเรียนรออนุมัติวิชา ' + c.title, body, ''));
}

// แจ้งครูเมื่อนักเรียนส่งข้อความ : รวมเป็นฉบับเดียวต่อวิชาในรอบที่ยังไม่ส่ง
function mail_message_(c, work, studentEmail) {
  const e = db_rows_('Enrollments').find(r => r.courseId === c.courseId && String(r.email) === studentEmail);
  const n = db_rows_('Messages').filter(m => m.courseId === c.courseId && String(m.from) === 'student' && m.readAt === '').length;
  const subject = 'คุณคิด: มีข้อความจากนักเรียนวิชา ' + c.title;
  const body = 'วิชา ' + mail_course_(c) + ' มีข้อความจากนักเรียนที่ยังไม่ได้อ่าน ' + n + ' ข้อความ\nล่าสุดจาก ' + (e ? mail_name_(e) : 'นักเรียน') + ' ในงาน ' + String(work.title) + '\nเปิดอ่านและตอบได้ที่หน้าแรกของครู: ' + APP_URL.replace('student.html', 'teacher.html');
  const waiting = db_rows_('Outbox').find(m => m.status === 'queued' && m.kind === 'message' && String(m.email) === String(c.ownerEmail).toLowerCase() && String(m.subject) === subject);
  if (waiting) { waiting.body = body + MAIL_FOOT; return db_update_('Outbox', waiting._row, waiting); }
  db_insert_('Outbox', mail_row_(c.ownerEmail, 'message', 'มีข้อความจากนักเรียนวิชา ' + c.title, body, ''));
}

// แจ้งนักเรียนเมื่อครูตอบ
function mail_reply_(c, work, e, text) {
  mail_queue_(e.email, 'reply', 'ครูตอบข้อความในงาน ' + work.title,
    'สวัสดี ' + mail_name_(e) + '\nครูตอบข้อความของคุณในงาน "' + String(work.title) + '" วิชา ' + mail_course_(c) + '\n\n' + text + '\n\nตอบกลับหรือดูข้อความได้ที่ ' + APP_URL);
}

function mail_extend_(c, x, work) {
  const e = db_rows_('Enrollments').find(r => r.courseId === c.courseId && String(r.email) === String(x.email));
  const ok = x.status === 'approved';
  mail_queue_(x.email, 'extend', (ok ? 'ครูอนุมัติให้เลื่อนส่ง ' : 'ครูไม่อนุมัติให้เลื่อนส่ง ') + (work ? work.title : ''),
    'สวัสดี ' + mail_name_(e || {}) + '\n\nวิชา ' + mail_course_(c) + '\nคำขอเลื่อนกำหนดส่งงาน "' + (work ? work.title : '') + '" ' +
    (ok ? 'ได้รับอนุมัติ กำหนดส่งใหม่คือ ' + String(x.newDue) : 'ไม่ได้รับอนุมัติ ให้ส่งตามกำหนดเดิม หรือคุยกับครูผู้สอน'));
}

const MAIL_RESULT_TEXT = {
  'ผ': 'ผ่าน (ผ)', 'มผ': 'ไม่ผ่าน (มผ)',
  'ร': 'ร (รอการแก้ไขผลการเรียน)', 'มส': 'มส (ไม่มีสิทธิ์ได้รับการตัดสินผล)'
};

// ประกาศผล: ส่งถึงนักเรียนทุกคนที่มีผล
function mail_results_(c, rows) {
  const out = [];
  rows.forEach(r => {
    if (!r.result || r.result === '–' || !r.email) return;
    const text = MAIL_RESULT_TEXT[r.result] || 'เกรด ' + r.result;
    let more = '';
    if (r.result === 'ร') more = '\n\nผล ร คือยังต้องแก้ไขให้ครบ ไม่มีกำหนดวันตายตัว ให้ส่งงานหรือทำส่วนที่ค้างต่อได้ในระบบ แล้วแจ้งครูเพื่อประเมินผลใหม่';
    else if (r.result === 'มส') more = '\n\nให้ติดต่อครูผู้สอนเพื่อแจ้งแนวทางต่อไป';
    out.push(mail_row_(r.email, 'result', 'ประกาศผลการเรียนวิชา ' + c.title,
      'สวัสดี ' + (String(r.name).trim() || 'นักเรียน') + '\n\nครูประกาศผลการเรียนวิชา ' + mail_course_(c) + ' แล้ว\nผลของคุณ: ' + text +
      (r.total !== null && r.total !== undefined ? '\nคะแนนรวม: ' + r.total + '%' : '') + more));
  });
  db_insertMany_('Outbox', out);
  return out.length;
}

// ---------- ส่งจริง (ตัวตั้งเวลาเรียก) ----------

function mail_flush_() {
  db_reset_();
  const queued = db_rows_('Outbox').filter(m => m.status === 'queued').slice(0, MAIL_BATCH);
  if (!queued.length) return 0;
  let left = MailApp.getRemainingDailyQuota();
  const done = {};
  queued.forEach(m => {
    if (left <= 0) return;
    try {
      MailApp.sendEmail({ to: String(m.email), subject: String(m.subject), body: String(m.body), name: 'คุณคิด' });
      done[m.mailId] = { status: 'sent', sentAt: Date.now() };
      left--;
    } catch (err) {
      console.error('mail: ' + err.message);
      const tries = Number(m.tries) + 1;
      done[m.mailId] = { status: tries >= MAIL_MAX_TRIES ? 'failed' : 'queued', tries: tries };
    }
  });
  return db_lock_(() => {
    let n = 0;
    db_rows_('Outbox').forEach(m => {
      const d = done[m.mailId];
      if (!d) return;
      db_update_('Outbox', m._row, Object.assign(m, d));
      if (d.status === 'sent') n++;
    });
    return n;
  });
}

// ผู้ดูแล: ดูสถานะอีเมลที่ส่งแทนระบบ (โควตารายวันของบัญชีเจ้าของสคริปต์)
function mail_status_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const rows = db_rows_('Outbox'), now = Date.now();
  const queued = rows.filter(m => m.status === 'queued');
  const old = queued.reduce((a, m) => Math.min(a, Number(m.createdAt) || now), now);
  return {
    ok: true, quota: MailApp.getRemainingDailyQuota(), queued: queued.length,
    failed: rows.filter(m => m.status === 'failed').length, sent: rows.filter(m => m.status === 'sent').length,
    waitMinutes: queued.length ? Math.round((now - old) / 60000) : 0
  };
}

// ลบรายการที่ส่งแล้ว/ล้มเหลวเกิน 7 วัน
function mail_clean_() {
  return db_lock_(() => {
    const cut = Date.now() - MAIL_KEEP_DAYS * DAY_MS;
    db_remove_('Outbox', m => m.status !== 'queued' && Number(m.createdAt) < cut);
  });
}

function mailKhunKhit() { mail_flush_(); }

function mail_install_() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'mailKhunKhit')) {
    ScriptApp.newTrigger('mailKhunKhit').timeBased().everyMinutes(5).create();
  }
}
