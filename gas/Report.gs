// รายงานภาพรวมสำหรับผู้ดูแล/ผู้บริหาร: ต่อภาคเรียน ต่อวิชา (ไม่แสดงชื่อนักเรียน แสดงเป็นจำนวน)
function report_get_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const now = term_keyOf_(plan_today_()), term = String(body.term || now);
  // วิชาที่ไม่ได้ระบุภาคเรียนนับรวมกับเทอมปัจจุบัน
  const courses = db_rows_('Courses').filter(c => String(c.term) === term || (!String(c.term) && term === now));
  const members = db_rows_('Members');
  const rows = courses.map(c => {
    const owner = { email: String(c.ownerEmail).toLowerCase(), isAdmin: false, isTeacher: true };
    const p = progress_get_({ courseId: c.courseId }, owner);
    if (!p.ok) return null;
    const cfg = grade_config_(c);
    const students = p.students.length, works = p.works;
    const sent = p.students.reduce((n, s) => n + s.sent, 0);
    const overdue = p.students.filter(s => s.overdue.length).length;
    const behind = p.students.filter(s => s.plan && s.plan.behind.length).length;
    const away = p.students.filter(s => s.daysAway >= HOME_DAY_AWAY || s.daysAway < 0).length;
    const risk = p.students.filter(s => s.overdue.length || (s.plan && s.plan.behind.length) || s.daysAway >= HOME_DAY_AWAY || s.daysAway < 0).length;
    const m = members.find(x => String(x.email).toLowerCase() === owner.email);
    return {
      courseId: c.courseId, title: String(c.title), teacher: String(c.teacherName) || (m ? String(m.name) : owner.email),
      closed: course_isClosed_(c), announced: cfg.announcedAt > 0,
      students: students, pending: p.pending, works: works, waiting: p.waiting,
      submitPct: students && works ? Math.round(sent * 100 / (students * works)) : null,
      overdue: overdue, behind: behind, away: away, risk: risk
    };
  }).filter(Boolean).sort((a, b) => a.title < b.title ? -1 : 1);
  const emails = {};
  db_rows_('Enrollments').filter(e => e.status === 'approved' && courses.some(c => c.courseId === e.courseId)).forEach(e => { emails[String(e.email)] = true; });
  const sum = f => rows.reduce((n, r) => n + f(r), 0);
  const rated = rows.filter(r => r.submitPct !== null);
  return {
    ok: true, term: term, rows: rows,
    total: {
      courses: rows.length, open: rows.filter(r => !r.closed).length, teachers: rows.map(r => r.teacher).filter((t, i, a) => a.indexOf(t) === i).length,
      students: Object.keys(emails).length, enrollments: sum(r => r.students), pending: sum(r => r.pending), waiting: sum(r => r.waiting),
      submitPct: rated.length ? Math.round(sum(r => r.submitPct * r.students * r.works) / Math.max(1, sum(r => r.students * r.works))) : null,
      risk: sum(r => r.risk), announced: rows.filter(r => r.announced).length
    }
  };
}

// รายงานฉบับสมบูรณ์ของวิชาเดียว (ผู้ดูแล): ข้อมูลรายวิชา โครงสร้าง งาน สถิติ เกรด และรายชื่อนักเรียน
function report_course_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const c = db_rows_('Courses').find(x => x.courseId === String(body.courseId));
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const owner = { email: String(c.ownerEmail).toLowerCase(), isAdmin: false, isTeacher: true };
  const p = progress_get_({ courseId: c.courseId }, owner);
  if (!p.ok) return p;
  const cfg = grade_config_(c), g = grade_rows_(c, true).rows, info = info_view_(c);
  const members = db_rows_('Members'), m = members.find(x => String(x.email).toLowerCase() === owner.email);
  const draft = content_draftWorks_(c.courseId);
  const roster = work_roster_(c.courseId), emails = roster.map(e => String(e.email));
  const subs = db_rows_('Submissions').filter(s => s.courseId === c.courseId && emails.indexOf(String(s.email)) >= 0);
  const catName = id => { const k = cfg.categories.find(x => x.id === id); return k ? String(k.name) : ''; };
  const works = work_list_(c.courseId).filter(w => content_true_(w.published) && !draft[w.workId]).map(w => {
    const mine = subs.filter(s => s.workId === w.workId && s.status !== 'draft');
    const graded = mine.filter(work_hasScore_);
    const avg = graded.length ? work_round_(graded.reduce((n, s) => n + Number(s.score), 0) / graded.length) : null;
    return {
      title: String(w.title), mode: String(w.mode), maxScore: Number(w.maxScore), dueAt: String(w.dueAt), category: catName(w.categoryId),
      submitted: mine.length, graded: graded.length, avg: avg
    };
  });
  const items = content_items_(c.courseId);
  const units = content_units_(c.courseId).filter(u => content_true_(u.published)).map(u => {
    const list = items.filter(i => i.unitId === u.unitId);
    return { title: String(u.title), hours: Number(u.hours) || 0, weeks: Number(u.weeks) || 0, items: list.length, works: list.filter(i => i.kind === 'work').length };
  });
  const byEnroll = {};
  p.students.forEach(s => { byEnroll[s.enrollId] = s; });
  const students = g.map(r => {
    const s = byEnroll[r.enrollId] || {};
    return {
      name: r.name, studentId: r.studentId, classRoom: r.classRoom, number: r.number, sent: s.sent || 0, overdue: (s.overdue || []).length,
      daysAway: s.daysAway === undefined ? -1 : s.daysAway, total: r.total, result: r.result, missing: r.missing,
      criteria: r.criteria ? (r.criteria.pass ? 'ผ่าน' : 'ไม่ผ่าน') : ''
    };
  });
  const dist = {};
  students.forEach(s => { dist[s.result] = (dist[s.result] || 0) + 1; });
  const totals = students.filter(s => s.total !== null).map(s => s.total);
  return {
    ok: true,
    course: {
      courseId: c.courseId, title: String(c.title), code: String(c.code), term: String(c.term), rooms: String(c.rooms || ''), closed: course_isClosed_(c),
      teacher: String(c.teacherName) || (m ? String(m.name) : owner.email), announced: cfg.announcedAt > 0
    },
    info: info, config: { type: cfg.type, passMin: cfg.passMin, categories: cfg.categories.map(k => ({ name: String(k.name), weight: Number(k.weight) })) },
    units: units, works: works, students: students, dist: dist, workCount: works.length,
    avgTotal: totals.length ? Math.round(totals.reduce((n, v) => n + v, 0) / totals.length) : null, pending: p.pending
  };
}
