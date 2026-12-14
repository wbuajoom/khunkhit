// ความคืบหน้าทั้งห้องสำหรับครูเจ้าของวิชา: สถานะรายหน่วย งานที่ยังไม่ส่ง และการเข้าระบบล่าสุด

function progress_get_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const now = Date.now();
  const draft = content_draftWorks_(c.courseId);
  const works = {};
  work_list_(c.courseId).forEach(w => { if (content_true_(w.published) && !draft[w.workId]) works[w.workId] = w; });
  const toSubmit = Object.keys(works).map(id => works[id]).filter(w => w.mode === 'submit');
  const isPast = dueAt => !!dueAt && now > Date.parse(String(dueAt).replace(' ', 'T') + ':00+07:00');
  const allUnits = content_units_(c.courseId), today = plan_today_();

  const items = content_items_(c.courseId).filter(i => i.kind !== 'work' || works[i.refId]);
  const units = allUnits.filter(u => content_true_(u.published))
    .map(u => ({ unitId: u.unitId, title: String(u.title), items: items.filter(i => i.unitId === u.unitId) }));

  // จัดกลุ่มตามอีเมลครั้งเดียว ไม่ต้องไล่ทั้งชีตซ้ำต่อคน
  const prog = {}, subs = {}, seen = {};
  db_rows_('Progress').filter(p => p.courseId === c.courseId).forEach(p => { (prog[p.email] = prog[p.email] || {})[p.itemId] = p; });
  db_rows_('Submissions').filter(s => s.courseId === c.courseId).forEach(s => { (subs[s.email] = subs[s.email] || {})[s.workId] = s; });
  db_rows_('Sessions').forEach(s => { seen[s.email] = Math.max(seen[s.email] || 0, Number(s.lastUsedAt) || 0); });

  const students = work_roster_(c.courseId).map(e => {
    const email = String(e.email), p = prog[email] || {}, s = subs[email] || {};
    const sent = w => !!s[w.workId] && (s[w.workId].status === 'submitted' || work_hasScore_(s[w.workId]));
    let total = 0, got = 0, expected = 0;
    const plan = plan_for_(e, allUnits);
    const dues = plan_dues_(plan, items), dueOf = w => dues[w.workId] || String(w.dueAt);
    const behind = [];
    const cells = units.map(u => {
      let done = 0, touched = 0, req = 0, reqDone = 0, overdue = false;
      u.items.forEach(i => {
        const isWork = i.kind === 'work';
        const ok = isWork ? sent(works[i.refId]) : !!p[i.itemId] && content_true_(p[i.itemId].done);
        if (ok) done++;
        if (ok || (isWork ? !!s[i.refId] : !!p[i.itemId])) touched++;
        if (content_true_(i.required)) { req++; if (ok) reqDone++; }
        if (isWork && !ok && works[i.refId].mode === 'submit' && isPast(dueOf(works[i.refId]))) overdue = true;
      });
      total += req; got += reqDone;
      const slot = plan ? plan.units[u.unitId] : null;
      if (slot && slot.due < today) { expected += req; if (reqDone < req) behind.push(u.title); }
      const state = !u.items.length ? 'empty' : overdue ? 'overdue' : reqDone === req && (req || done === u.items.length) ? 'done' : touched ? 'opened' : 'none';
      return { state: state, done: done, count: u.items.length };
    });
    const missing = toSubmit.filter(w => !sent(w));
    return {
      name: String(e.name), classRoom: String(e.classRoom), number: String(e.number),
      percent: total ? Math.round(got * 100 / total) : 0, cells: cells,
      sent: toSubmit.length - missing.length,
      overdue: missing.filter(w => isPast(dueOf(w))).map(w => String(w.title)),
      plan: plan ? { week: plan.week, weeks: plan.weeks, behind: behind, expected: total ? Math.round(expected * 100 / total) : 0 } : null,
      daysAway: seen[email] ? Math.floor((now - seen[email]) / DAY_MS) : -1
    };
  });
  return {
    ok: true, course: course_view_(c), units: units.map(u => ({ unitId: u.unitId, title: u.title })),
    works: toSubmit.length, students: students,
    waiting: db_rows_('Submissions').filter(s => s.courseId === c.courseId && s.status === 'submitted' && works[s.workId] &&
      work_roster_(c.courseId).some(e => String(e.email) === String(s.email))).length,
    pending: db_rows_('Enrollments').filter(e => e.courseId === c.courseId && e.status === 'pending').length
  };
}
