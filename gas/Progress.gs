// ความคืบหน้าทั้งห้องสำหรับครูเจ้าของวิชา: สถานะรายหน่วย งานที่ยังไม่ส่ง และการเข้าระบบล่าสุด

function progress_get_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const now = Date.now();
  const draft = content_draftWorks_(c.courseId);
  const works = {};
  work_list_(c.courseId).forEach(w => { if (content_true_(w.published) && !draft[w.workId]) works[w.workId] = w; });
  const toSubmit = Object.keys(works).map(id => works[id]).filter(w => w.mode !== 'manual');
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

  const exts = extend_map_(c.courseId);
  const students = work_roster_(c.courseId).map(e => {
    const email = String(e.email), p = prog[email] || {}, s = subs[email] || {};
    const sent = w => !!s[w.workId] && (s[w.workId].status === 'submitted' || work_hasScore_(s[w.workId]));
    let total = 0, got = 0, expected = 0;
    const plan = plan_for_(e, allUnits);
    const dues = plan_finalDues_(c.courseId, e, plan, items, exts[email] || {}), dueOf = w => dues[w.workId] || String(w.dueAt);
    const behind = [];
    const cells = units.map(u => {
      let done = 0, touched = 0, req = 0, reqDone = 0, overdue = false;
      u.items.forEach(i => {
        const isWork = i.kind === 'work';
        const ok = isWork ? sent(works[i.refId]) : !!p[i.itemId];
        if (ok) done++;
        if (ok || (isWork ? !!s[i.refId] : !!p[i.itemId])) touched++;
        if (content_true_(i.required)) { req++; if (ok) reqDone++; }
        if (isWork && !ok && works[i.refId].mode !== 'manual' && isPast(dueOf(works[i.refId]))) overdue = true;
      });
      total += req; got += reqDone;
      const slot = plan ? plan.units[u.unitId] : null;
      if (slot && slot.due < today) { expected += req; if (reqDone < req) behind.push(u.title); }
      const state = !u.items.length ? 'empty' : overdue ? 'overdue' : reqDone === req && (req || done === u.items.length) ? 'done' : touched ? 'opened' : 'none';
      return { state: state, done: done, count: u.items.length };
    });
    const missing = toSubmit.filter(w => !sent(w));
    return {
      enrollId: e.enrollId, name: String(e.name), classRoom: String(e.classRoom), number: String(e.number),
      percent: total ? Math.round(got * 100 / total) : 0, cells: cells,
      sent: toSubmit.length - missing.length,
      overdue: missing.filter(w => isPast(dueOf(w))).map(w => String(w.title)),
      // units เรียงตรงกับรายการ units ด้านบน ; หน่วยที่ไม่ใส่สัปดาห์เป็น null
      plan: plan ? { week: plan.week, weeks: plan.weeks, behind: behind, expected: total ? Math.round(expected * 100 / total) : 0,
        startDate: plan.startDate, endDate: plan.endDate,
        units: units.map(u => { const x = plan.units[u.unitId]; return x ? { fromWeek: x.fromWeek, toWeek: x.toWeek, due: x.due } : null; }) } : null,
      daysAway: seen[email] ? Math.floor((now - seen[email]) / DAY_MS) : -1
    };
  });
  // งานรอตรวจของนักเรียนในห้อง เรียงจากส่งก่อน
  const inRoom = {};
  work_roster_(c.courseId).forEach(e => { inRoom[String(e.email)] = e; });
  const queue = db_rows_('Submissions').filter(s => s.courseId === c.courseId && s.status === 'submitted' && works[s.workId] && inRoom[String(s.email)])
    .sort((a, b) => (Number(a.submittedAt) || 0) - (Number(b.submittedAt) || 0));
  return {
    ok: true, course: course_view_(c), units: units.map(u => ({ unitId: u.unitId, title: u.title })),
    works: toSubmit.length, students: students,
    waiting: queue.length,
    queue: queue.slice(0, 8).map(q => { const e = inRoom[String(q.email)]; return { enrollId: e.enrollId, name: String(e.name), workId: q.workId, title: String(works[q.workId].title) }; }),
    pending: db_rows_('Enrollments').filter(e => e.courseId === c.courseId && e.status === 'pending').length
  };
}
