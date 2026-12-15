// ลบข้อมูลถาวร: ลบวิชา (เจ้าของวิชา ต้องปิดวิชาก่อน) และลบข้อมูลนักเรียนรายคน (ผู้ดูแลเท่านั้น)
// ลบจริงจากชีตและไฟล์ใน Drive ; ชุดสำรองรายวัน (14 วัน) และรายเดือน (6 เดือน) ยังมีข้อมูลเดิมจนกว่าจะถูกลบตามรอบ

function delete_files_(subs) {
  let ids = [];
  subs.forEach(s => { ids = ids.concat(work_files_(s)); });
  work_trash_(ids);
  return ids.length;
}

function delete_course_(body, user) {
  let files = [];
  const res = content_edit_(body, user, c => {
    if (!course_isClosed_(c)) return { ok: false, error: 'ปิดวิชาก่อน จึงจะลบวิชาได้' };
    if (String(body.confirm || '') !== String(c.title)) return { ok: false, error: 'พิมพ์ชื่อวิชาให้ตรงเพื่อยืนยันการลบ' };
    const id = c.courseId;
    files = db_rows_('Submissions').filter(s => s.courseId === id);
    ['Units', 'Items', 'Works', 'Submissions', 'Progress', 'Enrollments', 'Extensions', 'Messages'].forEach(n => db_keep_(n, r => r.courseId !== id));
    db_keep_('Announcements', a => a.courseId !== id && !(a.scope === 'system' && a.target === id));
    db_keep_('Courses', r => r.courseId !== id);
    return { ok: true };
  });
  if (res.ok) res.files = delete_files_(files);
  return res;
}

// สรุปข้อมูลของนักเรียนหนึ่งคน (ก่อนลบ)
function delete_studentInfo_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) return { ok: false, error: 'ใส่อีเมลของนักเรียน' };
  if (db_rows_('Members').some(m => String(m.email).toLowerCase() === email)) return { ok: false, error: 'อีเมลนี้เป็นครูหรือผู้ดูแล ลบจากหน้านี้ไม่ได้' };
  const mine = r => String(r.email).toLowerCase() === email;
  const enr = db_rows_('Enrollments').filter(mine), courses = db_rows_('Courses');
  const subs = db_rows_('Submissions').filter(mine);
  return {
    ok: true, email: email,
    names: enr.map(e => String(e.name)).filter((n, i, a) => a.indexOf(n) === i),
    enrollments: enr.map(e => { const c = courses.find(r => r.courseId === e.courseId); return { title: c ? String(c.title) : '', term: c ? String(c.term) : '', status: String(e.status) }; }),
    submissions: subs.length, files: subs.reduce((n, s) => n + work_files_(s).length, 0),
    progress: db_rows_('Progress').filter(mine).length,
    messages: db_rows_('Messages').filter(m => String(m.studentEmail).toLowerCase() === email).length
  };
}

function delete_student_(body, user) {
  const info = delete_studentInfo_(body, user);
  if (!info.ok) return info;
  if (String(body.confirm || '').trim().toLowerCase() !== info.email) return { ok: false, error: 'พิมพ์อีเมลให้ตรงเพื่อยืนยันการลบ' };
  let subs = [];
  const res = db_lock_(() => {
    const mine = r => String(r.email).toLowerCase() === info.email;
    subs = db_rows_('Submissions').filter(mine);
    db_rows_('Sessions').filter(mine).forEach(r => CacheService.getScriptCache().remove('s:' + r.sessionHash));
    ['Enrollments', 'Submissions', 'Progress', 'Extensions', 'Sessions', 'Outbox'].forEach(n => db_keep_(n, r => !mine(r)));
    db_keep_('Messages', r => String(r.studentEmail).toLowerCase() !== info.email);
    return { ok: true };
  });
  CacheService.getScriptCache().remove('members');
  res.files = delete_files_(subs);
  return res;
}
