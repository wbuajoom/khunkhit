// เนื้อหารายวิชา: หน่วย รายการเรียน และความคืบหน้า
// นักเรียนได้รับเฉพาะหน่วยที่เผยแพร่ ; หน่วยที่ยังล็อกจะไม่ส่งรายการและลิงก์ไปที่เครื่อง

const ITEM_KINDS = ['video', 'reading', 'link', 'live', 'note', 'work'];

function content_byOrder_(a, b) { return Number(a.order) - Number(b.order); }
function content_true_(v) { return String(v).toLowerCase() === 'true'; }
function content_url_(v) {
  const s = String(v || '').trim();
  return s.length <= 500 && /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
}
// 'YYYY-MM-DD HH:mm' ที่เป็นวันจริง ไม่ใช่คืนค่าว่าง
function content_when_(v) {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2}) ([01]\d|2[0-3]):[0-5]\d$/);
  const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d && d.getUTCDate() === +m[3] && d.getUTCMonth() === +m[2] - 1 ? m[0] : '';
}
function content_nextOrder_(rows) { return rows.reduce((m, r) => Math.max(m, Number(r.order) || 0), 0) + 1; }

function content_item_(i) {
  return {
    itemId: i.itemId, unitId: i.unitId, kind: String(i.kind), title: String(i.title), url: String(i.url),
    note: String(i.note), liveAt: String(i.liveAt), required: content_true_(i.required), refId: String(i.refId || '')
  };
}

function content_units_(courseId) {
  return db_rows_('Units').filter(u => u.courseId === courseId).sort(content_byOrder_);
}
function content_items_(courseId) {
  return db_rows_('Items').filter(i => i.courseId === courseId).sort(content_byOrder_);
}

// รายการใบงาน: ใช้ชื่อ คะแนน และกำหนดส่งจากตัวงานเสมอ
function content_withWork_(item, w) {
  return Object.assign(item, { title: String(w.title), mode: String(w.mode), maxScore: Number(w.maxScore), dueAt: String(w.dueAt), workPublished: content_true_(w.published), counted: work_graded_(w) });
}

// งานที่อยู่ในหน่วยฉบับร่าง: ยังไม่นับคะแนน
function content_draftWorks_(courseId) {
  const draft = {}, out = {};
  content_units_(courseId).forEach(u => { if (!content_true_(u.published)) draft[u.unitId] = true; });
  content_items_(courseId).forEach(i => { if (i.kind === 'work' && draft[i.unitId]) out[i.refId] = true; });
  return out;
}

// งานที่อยู่ในหน่วยร่างหรือหน่วยล็อก: นักเรียนยังไม่เห็นและยังส่งไม่ได้
function content_hiddenWorks_(c, email) {
  const hidden = {};
  content_items_(c.courseId).forEach(i => { if (i.kind === 'work') hidden[i.refId] = true; });
  content_path_(c, email).units.forEach(u => u.items.forEach(i => { if (i.kind === 'work') delete hidden[i.refId]; }));
  return hidden;
}

// ---------- ครู ----------

function content_get_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const items = content_items_(c.courseId), works = work_list_(c.courseId), used = {};
  items.forEach(i => { if (i.kind === 'work') used[i.refId] = true; });
  const view = i => {
    const w = i.kind === 'work' && works.find(x => x.workId === i.refId);
    return w ? content_withWork_(content_item_(i), w) : content_item_(i);
  };
  return {
    ok: true,
    course: Object.assign(course_view_(c), { sequential: content_true_(c.sequential) }),
    categories: grade_config_(c).categories,
    freeWorks: works.filter(w => !used[w.workId]).map(w => ({ workId: w.workId, title: String(w.title), mode: String(w.mode) })),
    units: content_units_(c.courseId).map(u => ({
      unitId: u.unitId, title: String(u.title), published: content_true_(u.published),
      weeks: plan_int_(u.weeks, 52) || '', hours: Number(u.hours) || '',
      items: items.filter(i => i.unitId === u.unitId).map(view)
    }))
  };
}

// ทุกคำสั่งแก้ไขผ่านที่นี่: ล็อกและตรวจความเป็นเจ้าของวิชาก่อนเสมอ
function content_edit_(body, user, fn) {
  return db_lock_(() => {
    const c = course_own_(body.courseId, user);
    return c ? fn(c) : { ok: false, error: 'ไม่พบวิชานี้' };
  });
}

function content_setSequential_(body, user) {
  return content_edit_(body, user, c => {
    c.sequential = body.sequential === true; c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true };
  });
}

function content_saveUnit_(body, user) {
  const title = course_text_(body.title, 120);
  if (!title) return { ok: false, error: 'ใส่ชื่อหน่วย' };
  // สัปดาห์/ชั่วโมง: ไม่ส่งมา = คงค่าเดิม ; ส่งค่าว่าง = ล้าง
  const num = (v, max, label) => {
    if (v === undefined) return undefined;
    const n = v === '' || v === null ? '' : Number(v);
    if (n === '' || (isFinite(n) && n > 0 && n <= max && n === Math.round(n * 2) / 2)) return n;
    throw new Error(label);
  };
  let weeks, hours;
  try {
    weeks = num(body.weeks, 52, 'จำนวนสัปดาห์ต้องเป็น 1 ถึง 52');
    hours = num(body.hours, 200, 'จำนวนชั่วโมงต้องมากกว่า 0 และไม่เกิน 200');
    if (weeks && weeks !== Math.round(weeks)) throw new Error('จำนวนสัปดาห์ต้องเป็นจำนวนเต็ม');
  } catch (e) { return { ok: false, error: e.message }; }
  return content_edit_(body, user, c => {
    const units = content_units_(c.courseId), now = Date.now();
    if (body.unitId) {
      const u = units.find(r => r.unitId === body.unitId);
      if (!u) return { ok: false, error: 'ไม่พบหน่วยนี้' };
      u.title = title; u.published = body.published === true; u.updatedAt = now;
      if (weeks !== undefined) u.weeks = weeks;
      if (hours !== undefined) u.hours = hours;
      db_update_('Units', u._row, u);
      return { ok: true, unitId: u.unitId };
    }
    const unitId = admin_id_('unit');
    db_insert_('Units', {
      unitId: unitId, courseId: c.courseId, order: content_nextOrder_(units), title: title,
      published: body.published === true, createdAt: now, updatedAt: now,
      weeks: weeks === undefined ? '' : weeks, hours: hours === undefined ? '' : hours
    });
    return { ok: true, unitId: unitId };
  });
}

function content_saveItem_(body, user) {
  const kind = ITEM_KINDS.indexOf(body.kind) >= 0 ? body.kind : '';
  if (kind === 'work') return content_saveWorkItem_(body, user);
  const title = course_text_(body.title, 160);
  const note = String(body.note || '').replace(/\r/g, '').trim().slice(0, 2000);
  const url = content_url_(body.url);
  let liveAt = '';
  if (!kind) return { ok: false, error: 'เลือกชนิดรายการ' };
  if (!title) return { ok: false, error: 'ใส่ชื่อรายการ' };
  if (String(body.url || '').trim() && !url) return { ok: false, error: 'ลิงก์ต้องขึ้นต้นด้วย https://' };
  if (['video', 'reading', 'link'].indexOf(kind) >= 0 && !url) return { ok: false, error: 'ใส่ลิงก์ที่ขึ้นต้นด้วย https://' };
  if (kind === 'note' && !note) return { ok: false, error: 'ใส่ข้อความ' };
  if (kind === 'live') {
    liveAt = content_when_(body.liveAt);
    if (!liveAt) return { ok: false, error: 'เลือกวันและเวลานัดหมายให้ถูกต้อง' };
  }
  return content_edit_(body, user, c => {
    const now = Date.now();
    const data = { kind: kind, title: title, url: url, note: note, liveAt: liveAt, required: body.required === true, updatedAt: now, refId: '' };
    const items = content_items_(c.courseId);
    if (body.itemId) {
      const it = items.find(r => r.itemId === body.itemId);
      if (!it) return { ok: false, error: 'ไม่พบรายการนี้' };
      db_update_('Items', it._row, Object.assign(it, data));
      return { ok: true };
    }
    if (!content_units_(c.courseId).some(u => u.unitId === body.unitId)) return { ok: false, error: 'ไม่พบหน่วยนี้' };
    db_insert_('Items', Object.assign({
      itemId: admin_id_('item'), unitId: body.unitId, courseId: c.courseId,
      order: content_nextOrder_(items.filter(r => r.unitId === body.unitId)), createdAt: now
    }, data));
    return { ok: true };
  });
}

// ใบงาน/ภาระงานในหน่วย: สร้างงานใหม่ (body.work) หรือเลือกงานที่มีอยู่ (body.refId)
function content_saveWorkItem_(body, user) {
  return content_edit_(body, user, c => {
    const items = content_items_(c.courseId), now = Date.now();
    const it = body.itemId ? items.find(r => r.itemId === body.itemId) : null;
    if (body.itemId && !it) return { ok: false, error: 'ไม่พบรายการนี้' };
    const unitId = it ? it.unitId : body.unitId;
    if (!content_units_(c.courseId).some(u => u.unitId === unitId)) return { ok: false, error: 'ไม่พบหน่วยนี้' };
    let refId = it && it.kind === 'work' ? String(it.refId) : String(body.refId || '');
    let title;
    if (refId) {
      const w = work_list_(c.courseId).find(r => r.workId === refId);
      if (!w) return { ok: false, error: 'ไม่พบงานนี้' };
      if (items.some(r => r.kind === 'work' && r.refId === refId && (!it || r.itemId !== it.itemId))) return { ok: false, error: 'งานนี้อยู่ในหน่วยแล้ว' };
      title = String(w.title);
    } else {
      const f = work_fields_(Object.assign({}, body.work, { published: true }), c);
      if (f.error) return { ok: false, error: f.error };
      refId = work_insert_(c.courseId, f.data);
      title = f.data.title;
    }
    const data = { kind: 'work', title: title, url: '', note: '', liveAt: '', required: body.required === true, updatedAt: now, refId: refId };
    if (it) db_update_('Items', it._row, Object.assign(it, data));
    else db_insert_('Items', Object.assign({
      itemId: admin_id_('item'), unitId: unitId, courseId: c.courseId,
      order: content_nextOrder_(items.filter(r => r.unitId === unitId)), createdAt: now
    }, data));
    return { ok: true };
  });
}

// target: unit | item
function content_delete_(body, user) {
  return content_edit_(body, user, c => {
    const id = String(body.id || '');
    if (body.target === 'item') {
      db_remove_('Items', r => r.courseId === c.courseId && r.itemId === id);
    } else if (body.target === 'unit') {
      if (!content_units_(c.courseId).some(u => u.unitId === id)) return { ok: false, error: 'ไม่พบหน่วยนี้' };
      db_remove_('Items', r => r.courseId === c.courseId && r.unitId === id);
      db_remove_('Units', r => r.unitId === id);
    } else return { ok: false, error: 'คำสั่งไม่ถูกต้อง' };
    return { ok: true };
  });
}

// ย้ายขึ้น/ลงหนึ่งตำแหน่ง
function content_move_(body, user) {
  return content_edit_(body, user, c => {
    const isUnit = body.target === 'unit';
    const name = isUnit ? 'Units' : 'Items', key = isUnit ? 'unitId' : 'itemId';
    let rows = isUnit ? content_units_(c.courseId) : content_items_(c.courseId);
    const cur = rows.find(r => r[key] === body.id);
    if (!cur) return { ok: false, error: 'ไม่พบรายการนี้' };
    if (!isUnit) rows = rows.filter(r => r.unitId === cur.unitId);
    const other = rows[rows.indexOf(cur) + (body.dir === -1 ? -1 : 1)];
    if (!other) return { ok: true };
    const o = cur.order;
    cur.order = other.order; other.order = o;
    db_update_(name, cur._row, cur);
    db_update_(name, other._row, other);
    return { ok: true };
  });
}

// ---------- นักเรียน ----------

function content_enrolled_(courseId, user) {
  const ok = db_rows_('Enrollments').some(e => e.courseId === courseId && String(e.email) === user.email && e.status === 'approved');
  return ok ? db_rows_('Courses').find(c => c.courseId === courseId) || null : null;
}

// คำนวณเส้นทางเรียน: หน่วยที่เผยแพร่ ความคืบหน้า และการล็อกตามลำดับ
function content_path_(c, email) {
  const done = {}, opened = {};
  db_rows_('Progress').filter(p => String(p.email) === email && p.courseId === c.courseId).forEach(p => {
    done[p.itemId] = opened[p.itemId] = true; // เปิดบทเรียนแล้ว = เรียนแล้ว ; ใบงานคิดจากการส่งด้านล่าง
  });
  const works = {}, subs = {};
  work_list_(c.courseId).forEach(w => { works[w.workId] = w; });
  db_rows_('Submissions').filter(s => s.courseId === c.courseId && String(s.email) === email).forEach(s => { subs[s.workId] = s; });
  // ใบงานนับว่าเสร็จเมื่อส่งแล้วหรือได้คะแนนแล้ว ; ถูกส่งคืนยังไม่นับ
  const items = content_items_(c.courseId).filter(i => i.kind !== 'work' || (works[i.refId] && content_true_(works[i.refId].published)));
  const allUnits = content_units_(c.courseId);
  const plan = plan_for_(plan_enrollment_(c.courseId, email), allUnits);
  const dues = plan_finalDues_(c.courseId, plan_enrollment_(c.courseId, email), plan, items), today = plan_today_();
  items.filter(i => i.kind === 'work').forEach(i => {
    const s = subs[i.refId];
    delete done[i.itemId];
    if (s && (s.status === 'submitted' || work_hasScore_(s))) done[i.itemId] = true;
  });
  const sequential = content_true_(c.sequential);
  let blocked = false, total = 0, got = 0;
  const units = allUnits.filter(u => content_true_(u.published)).map(u => {
    const list = items.filter(i => i.unitId === u.unitId);
    const req = list.filter(i => content_true_(i.required));
    const reqDone = req.filter(i => done[i.itemId]).length;
    const locked = sequential && blocked;
    const complete = !locked && reqDone === req.length;
    total += req.length; got += reqDone;
    const slot = plan ? plan.units[u.unitId] : null;
    if (!complete) blocked = true;
    return {
      unitId: u.unitId, title: String(u.title), locked: locked, complete: complete && list.length > 0,
      done: list.filter(i => done[i.itemId]).length, count: list.length,
      hours: Number(u.hours) || 0, start: slot ? slot.start : '', due: slot ? slot.due : '',
      fromWeek: slot ? slot.fromWeek : 0, toWeek: slot ? slot.toWeek : 0,
      late: !!slot && slot.due < today && list.length > 0 && reqDone < req.length,
      items: locked ? [] : list.map(i => {
        const view = Object.assign(content_item_(i), { done: !!done[i.itemId], opened: !!opened[i.itemId] });
        if (i.kind !== 'work') return view;
        const full = Object.assign(content_withWork_(view, works[i.refId]), { sub: work_sub_(subs[i.refId]) });
        if (dues[i.refId]) full.dueAt = dues[i.refId];
        return full;
      })
    };
  });
  return {
    units: units, percent: total ? Math.round(got * 100 / total) : 0, complete: total > 0 && got === total,
    plan: plan ? { startDate: plan.startDate, endDate: plan.endDate, week: plan.week, weeks: plan.weeks, hours: plan.hours, pause: plan.pause } : null
  };
}

function content_myPath_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  if (!c) return { ok: false, error: 'คุณยังไม่ได้อยู่ในวิชานี้' };
  return Object.assign({ ok: true, course: course_view_(c), news: news_course_(c.courseId), info: info_view_(c), mine: work_mine_(body, user) }, content_path_(c, user.email));
}

// นักเรียนเปิดบทเรียน: บันทึกครั้งแรกครั้งเดียว และนับว่าเรียนแล้ว ไม่มีการติ๊กหรือยกเลิกเอง
// ตรวจสิทธิ์ก่อนเข้าคิว แล้วถือคิวเฉพาะช่วงเขียนความคืบหน้า
function content_mark_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  if (!c) return { ok: false, error: 'คุณยังไม่ได้อยู่ในวิชานี้' };
  const open = content_path_(c, user.email).units.some(u => u.items.some(i => i.itemId === body.itemId && i.kind !== 'work'));
  if (!open) return { ok: false, error: 'รายการนี้ยังไม่เปิดให้เรียน' };
  if (course_isClosed_(c)) return { ok: true }; // วิชาปิดแล้ว: เปิดอ่านได้ ไม่บันทึกเพิ่ม
  return db_lock_(() => {
    const now = Date.now();
    if (!db_rows_('Progress').some(p => String(p.email) === user.email && p.itemId === body.itemId)) {
      db_insert_('Progress', { email: user.email, courseId: c.courseId, itemId: body.itemId, done: true, openedAt: now, doneAt: now });
    }
    return { ok: true };
  });
}
