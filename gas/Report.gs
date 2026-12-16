// รายงาน: สรุปรวมหลายวิชา (ครูเห็นเฉพาะของตัวเอง ผู้ดูแลเห็นทั้งโรงเรียนหรือเลือกรายครู) และรายงานรายวิชาฉบับสมบูรณ์
// ผู้ลงนาม: หัวหน้ากลุ่มสาระการเรียนรู้ (ค่าตั้งต้น แก้ตอนพิมพ์ได้) และผู้บริหาร 2 ตำแหน่งตายตัว (รองผู้อำนวยการกลุ่มบริหารวิชาการ และผู้อำนวยการ) ผู้ดูแลตั้งชื่อ ; ครูผู้ลงนามเพิ่มได้ต่อวิชา

const REPORT_SETTING_KEYS = { school: 120, head: 100, deputy: 100, director: 100 };
const REPORT_SIGNERS_MAX = 10;

function report_settings_() {
  const out = { school: '', head: '', deputy: '', director: '' };
  db_rows_('Settings').forEach(r => { if (Object.prototype.hasOwnProperty.call(out, String(r.key))) out[String(r.key)] = String(r.value); });
  return out;
}

function report_teachers_() {
  return db_rows_('Members').filter(m => content_true_(m.active) && (String(m.role) === 'teacher' || String(m.role) === 'admin'))
    .map(m => ({ email: String(m.email).toLowerCase(), name: String(m.name) })).filter(m => m.name);
}

// ครูทุกคนอ่านค่าตั้งต้นของหัวรายงานและรายชื่อครูที่เลือกเป็นผู้ลงนามได้
function report_settingsGet_(body, user) {
  return { ok: true, settings: report_settings_(), teachers: report_teachers_(), admin: !!user.isAdmin };
}

function report_settingsSave_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  const data = body.settings || {};
  return db_lock_(() => {
    Object.keys(REPORT_SETTING_KEYS).forEach(k => {
      const value = String(data[k] === undefined ? '' : data[k]).replace(/[\r\n]+/g, ' ').trim().slice(0, REPORT_SETTING_KEYS[k]);
      const row = db_rows_('Settings').find(r => String(r.key) === k);
      if (row) { row.value = value; db_update_('Settings', row._row, row); } else db_insert_('Settings', { key: k, value: value });
    });
    return { ok: true, settings: report_settings_() };
  });
}

// เจ้าของวิชาหรือผู้ดูแลเท่านั้น
function report_access_(courseId, user) {
  const c = db_rows_('Courses').find(x => x.courseId === String(courseId));
  if (!c) return null;
  return user.isAdmin || String(c.ownerEmail).toLowerCase() === user.email ? c : null;
}
function report_owner_(c) { return { email: String(c.ownerEmail).toLowerCase(), isAdmin: false, isTeacher: true }; }
function report_ownerName_(c) {
  const m = db_rows_('Members').find(x => String(x.email).toLowerCase() === String(c.ownerEmail).toLowerCase());
  return String(c.teacherName) || (m ? String(m.name) : String(c.ownerEmail));
}

// ครูผู้ลงนามของวิชา: ค่าที่บันทึก ถ้ายังไม่มีใช้เจ้าของวิชา
function report_signers_(c) {
  let list = [];
  try { list = JSON.parse(c.signers || '[]'); } catch (e) { list = []; }
  list = (Array.isArray(list) ? list : []).map(x => String(x && x.name || '').trim()).filter(Boolean);
  return list.length ? list : [report_ownerName_(c)];
}

function report_saveSigners_(body, user) {
  return db_lock_(() => {
    const c = report_access_(body.courseId, user);
    if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
    const names = (Array.isArray(body.signers) ? body.signers : []).map(x => String(x || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80)).filter(Boolean);
    if (names.length > REPORT_SIGNERS_MAX) return { ok: false, error: 'ผู้ลงนามได้ไม่เกิน ' + REPORT_SIGNERS_MAX + ' คน' };
    c.signers = JSON.stringify(names.filter((n, i) => names.indexOf(n) === i).map(n => ({ name: n })));
    db_update_('Courses', c._row, c);
    return { ok: true, signers: report_signers_(c) };
  });
}

// ---------- สรุปรวมหลายวิชา ----------
function report_get_(body, user) {
  const now = term_keyOf_(plan_today_()), term = String(body.term || now);
  let courses = db_rows_('Courses').filter(c => String(c.term) === term || (!String(c.term) && term === now));
  const owners = {};
  courses.forEach(c => { owners[String(c.ownerEmail).toLowerCase()] = report_ownerName_(c); });
  let scope = '';
  if (!user.isAdmin) courses = courses.filter(c => String(c.ownerEmail).toLowerCase() === user.email);
  else if (body.teacher) { scope = String(body.teacher).toLowerCase(); courses = courses.filter(c => String(c.ownerEmail).toLowerCase() === scope); }
  const rows = courses.map(c => {
    const owner = report_owner_(c);
    const p = progress_get_({ courseId: c.courseId }, owner);
    if (!p.ok) return null;
    const cfg = grade_config_(c), g = grade_rows_(c, true).rows;
    const students = p.students.length, works = p.works;
    const sent = p.students.reduce((n, s) => n + s.sent, 0);
    const overdue = p.students.filter(s => s.overdue.length).length;
    const behind = p.students.filter(s => s.plan && s.plan.behind.length).length;
    const away = p.students.filter(s => s.daysAway >= HOME_DAY_AWAY || s.daysAway < 0).length;
    const risk = p.students.filter(s => s.overdue.length || (s.plan && s.plan.behind.length) || s.daysAway >= HOME_DAY_AWAY || s.daysAway < 0).length;
    const dist = {};
    g.forEach(r => { dist[r.result] = (dist[r.result] || 0) + 1; });
    const totals = g.filter(r => r.total !== null).map(r => r.total);
    return {
      courseId: c.courseId, title: String(c.title), code: String(c.code), teacher: report_ownerName_(c), teacherEmail: String(c.ownerEmail).toLowerCase(),
      closed: course_isClosed_(c), announced: cfg.announcedAt > 0,
      students: students, pending: p.pending, works: works, waiting: p.waiting,
      submitPct: students && works ? Math.round(sent * 100 / (students * works)) : null,
      overdue: overdue, behind: behind, away: away, risk: risk,
      dist: dist, avgTotal: totals.length ? Math.round(totals.reduce((n, v) => n + v, 0) / totals.length) : null,
      passPct: totals.length ? Math.round(g.filter(r => r.criteria ? r.criteria.pass : r.total !== null && r.total >= 50 && ['ร', 'มส', 'มผ'].indexOf(r.result) < 0).length * 100 / g.length) : null
    };
  }).filter(Boolean).sort((a, b) => a.title < b.title ? -1 : 1);
  const emails = {};
  db_rows_('Enrollments').filter(e => e.status === 'approved' && courses.some(c => c.courseId === e.courseId)).forEach(e => { emails[String(e.email)] = true; });
  const sum = f => rows.reduce((n, r) => n + f(r), 0);
  const rated = rows.filter(r => r.submitPct !== null);
  const dist = {};
  rows.forEach(r => Object.keys(r.dist).forEach(k => { dist[k] = (dist[k] || 0) + r.dist[k]; }));
  const teacherNames = rows.map(r => r.teacher).filter((t, i, a) => a.indexOf(t) === i);
  return {
    ok: true, term: term, rows: rows, admin: !!user.isAdmin, scope: scope,
    teachers: user.isAdmin ? Object.keys(owners).map(e => ({ email: e, name: owners[e] })).sort((a, b) => a.name < b.name ? -1 : 1) : [],
    settings: report_settings_(), signers: teacherNames, dist: dist,
    total: {
      courses: rows.length, open: rows.filter(r => !r.closed).length, teachers: teacherNames.length,
      students: Object.keys(emails).length, enrollments: sum(r => r.students), pending: sum(r => r.pending), waiting: sum(r => r.waiting),
      submitPct: rated.length ? Math.round(sum(r => r.submitPct * r.students * r.works) / Math.max(1, sum(r => r.students * r.works))) : null,
      risk: sum(r => r.risk), announced: rows.filter(r => r.announced).length
    }
  };
}

// ---------- รายงานรายวิชาฉบับสมบูรณ์ ----------
function report_course_(body, user) {
  const c = report_access_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const owner = report_owner_(c);
  const p = progress_get_({ courseId: c.courseId }, owner);
  if (!p.ok) return p;
  const cfg = grade_config_(c), g = grade_rows_(c, true).rows, info = info_view_(c);
  const draft = content_draftWorks_(c.courseId);
  const roster = work_roster_(c.courseId), emails = roster.map(e => String(e.email));
  const subs = db_rows_('Submissions').filter(s => s.courseId === c.courseId && emails.indexOf(String(s.email)) >= 0);
  const catName = id => { const k = cfg.categories.find(x => x.id === id); return k ? String(k.name) : ''; };
  const workList = work_list_(c.courseId).filter(w => content_true_(w.published) && !draft[w.workId]);
  const works = workList.map(w => {
    const mine = subs.filter(s => s.workId === w.workId && s.status !== 'draft');
    const graded = mine.filter(work_hasScore_);
    return {
      title: String(w.title), mode: String(w.mode), maxScore: Number(w.maxScore), dueAt: String(w.dueAt), category: catName(w.categoryId), counted: work_graded_(w),
      submitted: mine.length, graded: graded.length, late: mine.filter(s => content_true_(s.isLate)).length,
      avg: graded.length ? work_round_(graded.reduce((n, s) => n + Number(s.score), 0) / graded.length) : null
    };
  });
  const workTitle = {};
  workList.forEach(w => { workTitle[w.workId] = String(w.title); });
  const items = content_items_(c.courseId);
  const units = content_units_(c.courseId).filter(u => content_true_(u.published)).map(u => ({
    title: String(u.title), hours: Number(u.hours) || 0, weeks: Number(u.weeks) || 0,
    items: items.filter(i => i.unitId === u.unitId && (i.kind !== 'work' || workTitle[i.refId])).map(i => ({
      kind: String(i.kind), title: i.kind === 'work' ? workTitle[i.refId] : String(i.title), required: content_true_(i.required), liveAt: i.kind === 'live' ? String(i.liveAt) : ''
    }))
  }));
  const byEnroll = {};
  p.students.forEach(s => { byEnroll[s.enrollId] = s; });
  const students = g.map(r => {
    const s = byEnroll[r.enrollId] || {};
    return {
      name: r.name, studentId: r.studentId, classRoom: r.classRoom, number: r.number, sent: s.sent || 0, overdue: (s.overdue || []).length,
      behind: s.plan ? s.plan.behind.length : 0, daysAway: s.daysAway === undefined ? -1 : s.daysAway, cats: r.cats, total: r.total, result: r.result,
      missing: r.missing, criteria: r.criteria ? (r.criteria.pass ? 'ผ่าน' : 'ไม่ผ่าน') : ''
    };
  });
  const dist = {};
  students.forEach(s => { dist[s.result] = (dist[s.result] || 0) + 1; });
  const totals = students.filter(s => s.total !== null).map(s => s.total);
  const hist = [];
  for (let i = 0; i < 10; i++) hist.push(0);
  totals.forEach(v => { hist[Math.min(9, Math.floor(v / 10))]++; });
  const ext = db_rows_('Extensions').filter(e => e.courseId === c.courseId);
  const news = db_rows_('Announcements').filter(a => a.courseId === c.courseId && String(a.status) === 'published')
    .sort((a, b) => Number(b.createdAt) - Number(a.createdAt)).slice(0, 10).map(a => ({ title: String(a.title), author: String(a.authorName), createdAt: Number(a.createdAt) }));
  return {
    ok: true,
    course: {
      courseId: c.courseId, title: String(c.title), code: String(c.code), term: String(c.term), rooms: String(c.rooms || ''), closed: course_isClosed_(c),
      teacher: report_ownerName_(c), announced: cfg.announcedAt > 0
    },
    info: info, config: { type: cfg.type, passMin: cfg.passMin, scheme: cfg.scheme.slice().sort((a, b) => b.minScore - a.minScore), criteria: cfg.criteria,
      categories: cfg.categories.map(k => ({ name: String(k.name), weight: Number(k.weight) })) },
    units: units, works: works, students: students, dist: dist, hist: hist, workCount: works.length,
    avgTotal: totals.length ? Math.round(totals.reduce((n, v) => n + v, 0) / totals.length) : null, pending: p.pending,
    follow: { overdue: students.filter(s => s.overdue).length, behind: students.filter(s => s.behind).length, away: students.filter(s => s.daysAway >= HOME_DAY_AWAY || s.daysAway < 0).length },
    extensions: { total: ext.length, approved: ext.filter(e => e.status === 'approved').length, rejected: ext.filter(e => e.status === 'rejected').length, pending: ext.filter(e => e.status === 'pending').length },
    paused: roster.filter(e => String(e.pauseStart || '')).length,
    news: news, signers: report_signers_(c), settings: report_settings_()
  };
}
