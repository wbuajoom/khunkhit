// หน้าแรกรวมทุกวิชา: ครูเห็นสิ่งที่ต้องทำ นักเรียนเห็นสิ่งที่ต้องส่งและผลล่าสุด
const HOME_DAY_AWAY = 7;
const HOME_SOON_DAYS = 7;
const HOME_LIMIT = 8;

function home_dueMs_(dueAt) {
  const t = String(dueAt || '');
  if (!t) return NaN;
  return Date.parse(t.length > 10 ? t.replace(' ', 'T') + ':00+07:00' : t + 'T23:59:00+07:00');
}

// นัดหมายที่จะถึงใน 14 วัน (รายการชนิดนัดหมายในหน่วยที่เผยแพร่แล้ว)
function home_meets_(items, tag) {
  const from = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
  const to = plan_addDays_(plan_today_(), 14) + ' 23:59';
  return items.filter(i => i.kind === 'live' && i.liveAt && i.liveAt >= from && i.liveAt <= to)
    .map(i => Object.assign({}, tag, { itemId: i.itemId, title: i.title, liveAt: i.liveAt, note: i.note, hasLink: !!i.url }));
}

function home_teacher_(user) {
  const now = Date.now();
  const out = { ok: true, waiting: 0, queue: [], follow: [], followTotal: 0, pending: [], soon: [], meets: [], ext: [] };
  db_rows_('Courses').filter(c => String(c.ownerEmail) === user.email && !course_isClosed_(c)).forEach(c => {
    const p = progress_get_({ courseId: c.courseId }, user);
    if (!p.ok) return;
    const tag = { courseId: c.courseId, courseTitle: String(c.title), color: String(c.color) };
    out.waiting += p.waiting;
    const open = {};
    content_units_(c.courseId).forEach(u => { if (content_true_(u.published)) open[u.unitId] = true; });
    out.meets = out.meets.concat(home_meets_(content_items_(c.courseId).filter(i => open[i.unitId]).map(i => ({ itemId: i.itemId, kind: String(i.kind), title: String(i.title), liveAt: String(i.liveAt), note: String(i.note), url: String(i.url) })), tag));
    p.queue.forEach(q => out.queue.push(Object.assign({}, tag, q)));
    p.students.forEach(s => {
      const behind = s.plan ? s.plan.behind.length : 0, away = s.daysAway >= HOME_DAY_AWAY || s.daysAway < 0;
      if (!s.overdue.length && !behind && !away) return;
      out.followTotal++;
      out.follow.push(Object.assign({}, tag, { enrollId: s.enrollId, name: s.name, classRoom: s.classRoom, number: s.number,
        overdue: s.overdue.length, behind: behind, daysAway: s.daysAway }));
    });
    if (p.pending) out.pending.push(Object.assign({}, tag, { count: p.pending }));
    const roster = work_roster_(c.courseId).map(e => String(e.email));
    const subs = db_rows_('Submissions').filter(s => s.courseId === c.courseId && (s.status === 'submitted' || work_hasScore_(s)));
    const draft = content_draftWorks_(c.courseId);
    work_list_(c.courseId).forEach(w => {
      if (!content_true_(w.published) || draft[w.workId] || w.mode === 'manual') return;
      const ms = home_dueMs_(w.dueAt);
      if (isNaN(ms) || ms < now || ms > now + HOME_SOON_DAYS * DAY_MS) return;
      const sent = roster.filter(em => subs.some(s => s.workId === w.workId && String(s.email) === em)).length;
      if (sent < roster.length) out.soon.push(Object.assign({}, tag, { workId: w.workId, title: String(w.title), dueAt: String(w.dueAt), missing: roster.length - sent, _ms: ms }));
    });
  });
  // คนที่ค้างหนักสุดขึ้นก่อน
  out.ext = extend_pending_(db_rows_('Courses').filter(c => String(c.ownerEmail) === user.email && !course_isClosed_(c)));
  const weight = f => f.overdue * 2 + f.behind * 2 + (f.daysAway >= HOME_DAY_AWAY ? 1 : 0);
  out.follow.sort((a, b) => weight(b) - weight(a));
  out.follow = out.follow.slice(0, HOME_LIMIT);
  out.queue = out.queue.slice(0, HOME_LIMIT);
  out.meets.sort((a, b) => a.liveAt < b.liveAt ? -1 : 1);
  out.meets = out.meets.slice(0, HOME_LIMIT);
  out.soon.sort((a, b) => a._ms - b._ms);
  out.soon = out.soon.slice(0, HOME_LIMIT).map(s => { delete s._ms; return s; });
  return out;
}

function home_student_(user) {
  const now = Date.now(), week = now - 7 * DAY_MS;
  const subs = db_rows_('Submissions').filter(s => String(s.email) === user.email);
  const courses = db_rows_('Courses');
  const enrolled = db_rows_('Enrollments').filter(e => String(e.email) === user.email && e.status === 'approved');
  const todo = [];
  let meets = [];
  enrolled.forEach(e => {
    const c = courses.find(r => r.courseId === e.courseId);
    if (!c || course_isClosed_(c)) return;
    const tag = { courseId: c.courseId, courseTitle: String(c.title), color: String(c.color) };
    content_path_(c, user.email).units.forEach(u => { meets = meets.concat(home_meets_(u.items, tag)); });
    const hidden = content_hiddenWorks_(c, user.email), dues = plan_workDues_(c.courseId, user.email);
    work_list_(c.courseId).forEach(w => {
      if (!content_true_(w.published) || hidden[w.workId] || w.mode === 'manual') return;
      const s = subs.find(x => x.workId === w.workId), st = s ? String(s.status) : 'none';
      if (['none', 'returned', 'doing'].indexOf(st) < 0) return;
      const dueAt = dues[w.workId] || String(w.dueAt), ms = home_dueMs_(dueAt);
      todo.push({ courseId: c.courseId, courseTitle: String(c.title), color: String(c.color), workId: w.workId, title: String(w.title),
        mode: String(w.mode), dueAt: dueAt, late: !isNaN(ms) && ms < now, returned: st === 'returned', doing: st === 'doing' });
    });
  });
  todo.sort((a, b) => (a.dueAt || '9999').localeCompare(b.dueAt || '9999'));
  const latest = subs.filter(s => work_hasScore_(s)).sort((a, b) => (Number(b.gradedAt) || 0) - (Number(a.gradedAt) || 0)).slice(0, 5).map(s => {
    const w = db_rows_('Works').find(r => r.workId === s.workId), c = w && courses.find(r => r.courseId === w.courseId);
    return w && c ? { courseId: c.courseId, courseTitle: String(c.title), color: String(c.color), workId: w.workId, title: String(w.title),
      score: Number(s.score), maxScore: Number(w.maxScore), feedback: String(s.feedback) } : null;
  }).filter(Boolean);
  return {
    ok: true, meets: meets.sort((a, b) => a.liveAt < b.liveAt ? -1 : 1).slice(0, HOME_LIMIT), todo: todo.slice(0, HOME_LIMIT), todoTotal: todo.length, latest: latest,
    week: {
      lessons: db_rows_('Progress').filter(p => String(p.email) === user.email && Number(p.openedAt) > week).length,
      works: subs.filter(s => Number(s.submittedAt) > week).length
    }
  };
}
