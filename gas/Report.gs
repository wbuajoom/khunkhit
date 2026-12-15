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
