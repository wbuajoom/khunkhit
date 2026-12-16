// แฟ้มหลักฐานการเรียนรายคน (ครูเจ้าของวิชา): สรุปผลและงานที่ส่งทุกชิ้น พร้อมคะแนน ข้อความจากครู และคำตอบ
// รูปผลงานโหลดทีละภาพจากหน้าเว็บด้วยคำสั่ง photo ; พิมพ์/บันทึกเป็น PDF จากเบราว์เซอร์

function evidence_file_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const e = db_rows_('Enrollments').find(r => r.enrollId === body.enrollId && r.courseId === c.courseId && r.status === 'approved');
  if (!e) return { ok: false, error: 'ไม่พบนักเรียนคนนี้ในห้อง' };
  const email = String(e.email);
  const cfg = grade_config_(c), g = grade_rows_(c, true).rows.find(r => r.email === email);
  const draft = content_draftWorks_(c.courseId), cats = {};
  cfg.categories.forEach(x => { cats[x.id] = x.name; });
  const subs = db_rows_('Submissions').filter(s => s.courseId === c.courseId && String(s.email) === email);
  const works = work_list_(c.courseId).filter(w => content_true_(w.published) && !draft[w.workId]).map(w => {
    const s = subs.find(x => x.workId === w.workId), sub = work_sub_(s);
    const out = {
      workId: w.workId, title: String(w.title), mode: String(w.mode), maxScore: Number(w.maxScore), category: cats[w.categoryId] || '', counted: work_graded_(w),
      dueAt: String(w.dueAt), sub: sub
    };
    if (s && w.mode === 'submit') { out.blocks = work_blocks_(w); out.answers = work_answers_(s); }
    return out;
  });
  return {
    ok: true,
    course: { title: String(c.title), code: String(c.code), term: String(c.term), teacherName: String(c.teacherName) },
    student: { name: String(e.name), studentId: String(e.studentId), classRoom: String(e.classRoom), number: String(e.number) },
    result: g ? { total: g.total, result: g.result, criteria: g.criteria || null } : null,
    announced: cfg.announcedAt > 0, works: works
  };
}
