// ความคืบหน้าทั้งห้องสำหรับครูเจ้าของวิชา: สถานะรายหน่วย งานที่ยังไม่ส่ง และการเข้าระบบล่าสุด

function progress_get_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const now = Date.now();
  const draft = content_draftWorks_(c.courseId);
  const works = {};
  work_list_(c.courseId).forEach(w => { if (content_true_(w.published) && !draft[w.workId]) works[w.workId] = w; });
  const toSubmit = Object.keys(works).map(id => works[id]).filter(w => w.mode === 'submit');
  const isPast = w => !!w.dueAt && now > Date.parse(String(w.dueAt).replace(' ', 'T') + ':00+07:00');

  const items = content_items_(c.courseId).filter(i => i.kind !== 'work' || works[i.refId]);
  const units = content_units_(c.courseId).filter(u => content_true_(u.published))
    .map(u => ({ unitId: u.unitId, title: String(u.title), items: items.filter(i => i.unitId === u.unitId) }));

  // จัดกลุ่มตามอีเมลครั้งเดียว ไม่ต้องไล่ทั้งชีตซ้ำต่อคน
  const prog = {}, subs = {}, seen = {};
  db_rows_('Progress').filter(p => p.courseId === c.courseId).forEach(p => { (prog[p.email] = prog[p.email] || {})[p.itemId] = p; });
  db_rows_('Submissions').filter(s => s.courseId === c.courseId).forEach(s => { (subs[s.email] = subs[s.email] || {})[s.workId] = s; });
  db_rows_('Sessions').forEach(s => { seen[s.email] = Math.max(seen[s.email] || 0, Number(s.lastUsedAt) || 0); });

  const students = work_roster_(c.courseId).map(e => {
    const email = String(e.email), p = prog[email] || {}, s = subs[email] || {};
    const sent = w => !!s[w.workId] && (s[w.workId].status === 'submitted' || work_hasScore_(s[w.workId]));
    let total = 0, got = 0;
    const cells = units.map(u => {
      let done = 0, touched = 0, req = 0, reqDone = 0, overdue = false;
      u.items.forEach(i => {
        const isWork = i.kind === 'work';
        const ok = isWork ? sent(works[i.refId]) : !!p[i.itemId] && content_true_(p[i.itemId].done);
        if (ok) done++;
        if (ok || (isWork ? !!s[i.refId] : !!p[i.itemId])) touched++;
        if (content_true_(i.required)) { req++; if (ok) reqDone++; }
        if (isWork && !ok && works[i.refId].mode === 'submit' && isPast(works[i.refId])) overdue = true;
      });
      total += req; got += reqDone;
      const state = !u.items.length ? 'empty' : overdue ? 'overdue' : reqDone === req && (req || done === u.items.length) ? 'done' : touched ? 'opened' : 'none';
      return { state: state, done: done, count: u.items.length };
    });
    const missing = toSubmit.filter(w => !sent(w));
    return {
      name: String(e.name), classRoom: String(e.classRoom), number: String(e.number),
      percent: total ? Math.round(got * 100 / total) : 0, cells: cells,
      sent: toSubmit.length - missing.length,
      overdue: missing.filter(isPast).map(w => String(w.title)),
      daysAway: seen[email] ? Math.floor((now - seen[email]) / DAY_MS) : -1
    };
  });
  return {
    ok: true, course: course_view_(c), units: units.map(u => ({ unitId: u.unitId, title: u.title })),
    works: toSubmit.length, students: students
  };
}
