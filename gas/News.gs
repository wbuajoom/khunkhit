// ประกาศสองระดับ: ในวิชา (ครูเจ้าของวิชาประกาศได้เลย) และหน้าแรกนักเรียน (ผู้ดูแลประกาศ ครูส่งคำขอให้อนุมัติ)

function news_view_(a) {
  return {
    annId: a.annId, title: String(a.title), body: String(a.body), author: String(a.authorName), status: String(a.status),
    target: String(a.target), note: String(a.note), createdAt: Number(a.createdAt)
  };
}
function news_newest_(rows) { return rows.sort((a, b) => Number(b.createdAt) - Number(a.createdAt)); }
function news_course_(courseId) {
  return news_newest_(db_rows_('Announcements').filter(a => a.scope === 'course' && a.courseId === courseId)).slice(0, 5).map(news_view_);
}

// หน้าแรกนักเรียน: ถึงทุกคน หรือถึงนักเรียนของวิชาที่ตนอยู่
function news_mine_(user) {
  const mine = {}, courses = db_rows_('Courses');
  db_rows_('Enrollments').forEach(e => { if (String(e.email) === user.email && e.status === 'approved') mine[e.courseId] = true; });
  // ประกาศถึงทุกคน/วิชาที่ตนอยู่ (ระบบ) และประกาศในวิชาที่ตนลงทะเบียน
  const rows = db_rows_('Announcements').filter(a => a.status === 'published' &&
    ((a.scope === 'system' && (a.target === 'all' || mine[a.target])) || (a.scope === 'course' && mine[a.courseId])));
  return {
    ok: true,
    news: news_newest_(rows).slice(0, 8).map(a => {
      const cid = a.scope === 'course' ? a.courseId : a.target !== 'all' ? a.target : '';
      const c = cid && courses.find(r => r.courseId === cid);
      return Object.assign(news_view_(a), { courseId: c ? String(c.courseId) : '', courseTitle: c ? String(c.title) : '' });
    })
  };
}

// ครู: ส่ง courseId = ประกาศของวิชานั้น ; ไม่ส่ง = ประกาศหน้าแรก (ผู้ดูแลเห็นทั้งหมด ครูเห็นของตัวเอง)
function news_list_(body, user) {
  if (body.courseId) {
    const c = course_own_(body.courseId, user);
    return c ? { ok: true, course: course_view_(c), news: news_course_(c.courseId) } : { ok: false, error: 'ไม่พบวิชานี้' };
  }
  const courses = db_rows_('Courses');
  const rows = news_newest_(db_rows_('Announcements').filter(a => a.scope === 'system' && (user.isAdmin || String(a.authorEmail) === user.email))).slice(0, 50);
  return {
    ok: true, admin: !!user.isAdmin,
    // ผู้รับที่เลือกได้: ทุกคน หรือนักเรียนของวิชา (ครูเลือกได้เฉพาะวิชาตัวเอง)
    targets: courses.filter(c => user.isAdmin || String(c.ownerEmail) === user.email).map(c => ({ courseId: c.courseId, title: String(c.title) })),
    news: rows.map(a => {
      const c = courses.find(x => x.courseId === a.target);
      return Object.assign(news_view_(a), { targetName: a.target === 'all' ? 'นักเรียนทุกคน' : c ? 'นักเรียนวิชา ' + c.title : '', mine: String(a.authorEmail) === user.email });
    })
  };
}

function news_save_(body, user) {
  const title = course_text_(body.title, 120);
  const text = String(body.body || '').replace(/\r/g, '').trim().slice(0, 1000);
  if (!title) return { ok: false, error: 'ใส่หัวข้อประกาศ' };
  return db_lock_(() => {
    const scope = body.courseId ? 'course' : 'system';
    let target = '';
    if (scope === 'course') {
      if (!course_own_(body.courseId, user)) return { ok: false, error: 'ไม่พบวิชานี้' };
    } else {
      target = String(body.target || 'all');
      const c = db_rows_('Courses').find(x => x.courseId === target);
      if (target !== 'all' && !(c && (user.isAdmin || String(c.ownerEmail) === user.email))) return { ok: false, error: 'เลือกผู้รับให้ถูกต้อง' };
    }
    const status = scope === 'course' || user.isAdmin ? 'published' : 'pending';
    const now = Date.now();
    db_insert_('Announcements', {
      annId: admin_id_('ann'), scope: scope, courseId: scope === 'course' ? body.courseId : '', target: target, title: title, body: text,
      status: status, authorEmail: user.email, authorName: course_text_(user.name, 120), note: '', decidedBy: '', createdAt: now, updatedAt: now
    });
    return { ok: true, status: status };
  });
}

function news_decide_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const approve = body.approve === true;
  const note = course_text_(body.note, 200);
  return db_lock_(() => {
    const a = db_rows_('Announcements').find(r => r.annId === body.annId && r.scope === 'system');
    if (!a || a.status !== 'pending') return { ok: false, error: 'รายการนี้เปลี่ยนไปแล้ว กรุณาโหลดใหม่' };
    Object.assign(a, { status: approve ? 'published' : 'rejected', note: note, decidedBy: user.email, updatedAt: Date.now() });
    if (approve) a.createdAt = Date.now(); // แสดงเป็นประกาศใหม่ ณ วันที่เผยแพร่
    db_update_('Announcements', a._row, a);
    return { ok: true };
  });
}

// ลบ: ประกาศในวิชาโดยครูเจ้าของวิชา ; ประกาศหน้าแรกโดยผู้เขียนหรือผู้ดูแล
function news_delete_(body, user) {
  return db_lock_(() => {
    const a = db_rows_('Announcements').find(r => r.annId === body.annId);
    const allowed = a && (a.scope === 'course' ? !!course_own_(a.courseId, user) : user.isAdmin || String(a.authorEmail) === user.email);
    if (!allowed) return { ok: false, error: 'ไม่พบประกาศนี้' };
    db_remove_('Announcements', r => r.annId === a.annId);
    return { ok: true };
  });
}
