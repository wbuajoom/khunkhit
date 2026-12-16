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
  const out = { ok: true, waiting: 0, queue: [], follow: [], followTotal: 0, pending: [], soon: [], meets: [], ext: [], msgs: [] };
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
  out.msgs = msg_unreadForTeacher_(db_rows_('Courses').filter(c => String(c.ownerEmail) === user.email && !course_isClosed_(c))).slice(0, HOME_LIMIT);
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

const HOME_BAD_RESULTS = ['ร', 'มส', 'มผ', '0'];

// วิชาของนักเรียนที่แสดงบนภาพรวม: วิชาของภาคเรียนปัจจุบัน (หรือยังไม่เริ่ม) และวิชาของเทอมก่อนที่ยังไม่จบ
// ไม่จบ = ยังไม่ประกาศผล หรือประกาศแล้วได้ ร มส มผ เกรด 0 (นักเรียนถอนวิชาไม่ได้ จึงไม่มีวันหลุดจากรายการเอง)
function home_courses_(user) {
  const courses = db_rows_('Courses'), today = plan_today_(), out = [];
  db_rows_('Enrollments').filter(e => String(e.email) === user.email && e.status === 'approved').forEach(e => {
    const c = courses.find(r => r.courseId === e.courseId);
    if (!c) return;
    const term = term_info_(String(c.term || '')), past = !!term && term.end < today;
    let result = '', carry = false;
    if (past) {
      const cfg = grade_config_(c);
      if (cfg.announcedAt) {
        const row = grade_rows_(c, true).rows.find(r => r.email === user.email);
        result = row ? row.result : '';
        carry = !row || HOME_BAD_RESULTS.indexOf(result) >= 0;
      } else carry = true;
      if (!carry) return;
    }
    out.push({ c: c, e: e, carry: carry, result: result, locked: course_locked_(c, user.email) });
  });
  return out;
}

function home_student_(user, all) {
  const now = Date.now(), week = now - 7 * DAY_MS, today = plan_today_();
  const subs = db_rows_('Submissions').filter(s => String(s.email) === user.email);
  const list = home_courses_(user);
  const todo = [], bars = [], reminders = [], line = [];
  let meets = [], resume = null;
  const soonMs = now + HOME_SOON_DAYS * DAY_MS;
  list.forEach(x => {
    const c = x.c, tag = { courseId: c.courseId, courseTitle: String(c.title), color: String(c.color) };
    const path = content_path_(c, user.email), prog = course_progress_(c, user.email);
    const cfg = grade_config_(c);
    let next = null;
    for (const u of path.units) {
      const it = u.items.find(i => !i.done && i.kind !== 'work') || u.items.find(i => !i.done);
      if (it) { next = { kind: it.kind, refId: it.refId, itemId: it.itemId, title: it.title }; break; }
    }
    bars.push(Object.assign({}, tag, { term: String(c.term), carry: x.carry, result: x.result, closed: course_isClosed_(c), locked: x.locked,
      percent: prog.percent, complete: prog.complete, waiting: prog.waiting, late: prog.late, next: next }));
    if (!resume && !x.carry && !x.locked && next) resume = Object.assign({}, tag, next);
    if (x.locked) return;
    path.units.forEach(u => {
      meets = meets.concat(home_meets_(u.items, tag));
      if (u.due && !u.complete && u.due >= today && u.due <= plan_addDays_(today, 30)) {
        line.push(Object.assign({}, tag, { type: 'unit', title: u.title, at: u.due + ' 23:59' }));
      }
    });
    const hidden = content_hiddenWorks_(c, user.email), dues = plan_workDues_(c.courseId, user.email);
    work_list_(c.courseId).forEach(w => {
      if (!content_true_(w.published) || hidden[w.workId] || w.mode === 'manual') return;
      const s = subs.find(y => y.workId === w.workId), st = s ? String(s.status) : 'none';
      if (['none', 'returned', 'doing'].indexOf(st) < 0) return;
      const dueAt = dues[w.workId] || String(w.dueAt), ms = home_dueMs_(dueAt);
      const row = Object.assign({}, tag, { workId: w.workId, title: String(w.title), mode: String(w.mode), dueAt: dueAt,
        late: !isNaN(ms) && ms < now, returned: st === 'returned', doing: st === 'doing' });
      todo.push(row);
      if (row.late) reminders.push(Object.assign({ kind: 'late', rank: 1 }, row));
      else if (!isNaN(ms) && ms <= soonMs) reminders.push(Object.assign({ kind: 'soon', rank: 4 }, row));
      if (!row.late && dueAt && dueAt.slice(0, 10) <= plan_addDays_(today, 30)) line.push(Object.assign({}, tag, { type: 'work', title: row.title, at: dueAt.length > 10 ? dueAt : dueAt + ' 23:59', workId: w.workId }));
    });
    if (x.carry) reminders.push(Object.assign({ kind: 'carry', rank: 0, term: String(c.term), result: x.result }, tag));
    else if (prog.late) reminders.push(Object.assign({ kind: 'behind', rank: 2 }, tag));
    if (!x.carry && (cfg.criteria.submitPct !== null || cfg.criteria.scorePct !== null || cfg.criteria.requireAll)) {
      const row = grade_rows_(c, false).rows.find(r => r.email === user.email);
      const miss = row && row.criteria ? row.criteria.checks.filter(k => !k.ok) : [];
      if (miss.length) reminders.push(Object.assign({ kind: 'criteria', rank: 3, labels: miss.map(k => k.label) }, tag));
    }
  });
  const known = {};
  list.forEach(x => { known[x.c.courseId] = true; });
  // คำขอเลื่อนที่ครูตอบแล้วใน 7 วัน และคำขอเข้าเรียนที่ยังรออนุมัติ
  db_rows_('Extensions').filter(x => String(x.email) === user.email && known[x.courseId] && x.status !== 'pending' && Number(x.decidedAt) > week).forEach(x => {
    const w = db_rows_('Works').find(r => r.workId === x.workId), c = list.find(y => y.c.courseId === x.courseId).c;
    reminders.push({ kind: 'ext', rank: 5, courseId: c.courseId, courseTitle: String(c.title), color: String(c.color), workId: x.workId, title: w ? String(w.title) : '', approved: x.status === 'approved' });
  });
  list.forEach(x => {
    const un = msg_unreadCounts_(x.c.courseId, user.email, 'teacher'), ws = Object.keys(un);
    ws.forEach(wid => { const w = db_rows_('Works').find(r => r.workId === wid); reminders.push({ kind: 'reply', rank: 1, courseId: x.c.courseId, courseTitle: String(x.c.title), color: String(x.c.color), workId: wid, title: w ? String(w.title) : '', count: un[wid] }); });
  });
  const courses = db_rows_('Courses');
  db_rows_('Enrollments').filter(e => String(e.email) === user.email && e.status === 'pending').forEach(e => {
    const c = courses.find(r => r.courseId === e.courseId);
    if (c) reminders.push({ kind: 'pending', rank: 6, courseId: c.courseId, courseTitle: String(c.title), color: String(c.color) });
  });
  todo.sort((a, b) => (a.dueAt || '9999').localeCompare(b.dueAt || '9999'));
  reminders.sort((a, b) => a.rank - b.rank);
  line.sort((a, b) => a.at < b.at ? -1 : 1);
  meets.sort((a, b) => a.liveAt < b.liveAt ? -1 : 1);
  meets.forEach(m => line.push(Object.assign({}, m, { type: 'meet', at: m.liveAt })));
  line.sort((a, b) => a.at < b.at ? -1 : 1);
  const latest = subs.filter(s => work_hasScore_(s) && known[s.courseId]).sort((a, b) => (Number(b.gradedAt) || 0) - (Number(a.gradedAt) || 0)).slice(0, 5).map(s => {
    const w = db_rows_('Works').find(r => r.workId === s.workId), c = w && courses.find(r => r.courseId === w.courseId);
    return w && c ? { courseId: c.courseId, courseTitle: String(c.title), color: String(c.color), workId: w.workId, title: String(w.title),
      score: Number(s.score), maxScore: Number(w.maxScore), counted: work_graded_(w), feedback: String(s.feedback) } : null;
  }).filter(Boolean);
  const key = term_keyOf_(today), ti = term_info_(key);
  return {
    ok: true, meets: meets.slice(0, HOME_LIMIT), todo: all ? todo : todo.slice(0, HOME_LIMIT), todoTotal: todo.length, latest: latest,
    term: { key: key, daysLeft: ti ? Math.max(0, Math.round((Date.parse(ti.end) - Date.parse(today)) / DAY_MS)) : null },
    courses: bars, reminders: reminders.slice(0, 12), timeline: line.slice(0, 14), resume: resume,
    week: {
      lessons: db_rows_('Progress').filter(p => String(p.email) === user.email && Number(p.openedAt) > week).length,
      works: subs.filter(s => Number(s.submittedAt) > week).length
    }
  };
}

// ผลการเรียนรวมทุกวิชาที่เรียนอยู่ (ทุกภาคเรียน) สำหรับหน้า "ผลการเรียน"
function home_results_(user) {
  const out = [];
  const courses = db_rows_('Courses');
  db_rows_('Enrollments').filter(e => String(e.email) === user.email && e.status === 'approved').forEach(e => {
    const c = courses.find(r => r.courseId === e.courseId);
    if (!c) return;
    const m = work_mine_({ courseId: c.courseId }, user);
    if (!m.ok) return;
    out.push({ courseId: c.courseId, courseTitle: String(c.title), color: String(c.color), term: String(c.term), teacher: String(c.teacherName),
      earned: m.earned, max: m.max, graded: m.works.filter(w => w.sub && w.sub.status === 'graded').length, total: m.works.length,
      grade: m.grade || null, criteria: m.criteria ? { pass: m.criteria.pass, left: m.criteria.checks.filter(k => !k.ok).length } : null });
  });
  return { ok: true, results: out };
}
