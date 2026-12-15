// คัดลอกวิชา และแชร์โครงสร้างวิชาให้ครูท่านอื่นคัดลอก
// คัดลอก: หน่วย รายการ ใบงาน/แบบทดสอบ เกณฑ์คะแนน ข้อมูลรายวิชา (ไม่คัดลอกนักเรียน คำตอบ คะแนน ประกาศ)
// หน่วยทั้งหมดเป็นฉบับร่างเพื่อให้ครูตรวจก่อนเผยแพร่ ; ล้างกำหนดส่งและวันนัดหมายเพราะผูกกับภาคเรียนเดิม

// shared = true (ครูแชร์) หรือ 'template' (ผู้ดูแลตั้งเป็นเทมเพลตของโรงเรียน ซึ่งแชร์ด้วย)
function copy_isTemplate_(c) { return String(c.shared) === 'template'; }
function copy_isShared_(c) { return content_true_(c.shared) || copy_isTemplate_(c); }
function copy_allowed_(c, user) {
  return !!c && (String(c.ownerEmail) === user.email || copy_isShared_(c));
}

// ผู้ดูแลตั้ง/เลิกตั้งวิชาเป็นเทมเพลตของโรงเรียน
function copy_setTemplate_(body, user) {
  if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
  return db_lock_(() => {
    const c = db_rows_('Courses').find(r => r.courseId === body.courseId);
    if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
    c.shared = body.on === true ? 'template' : false;
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true, template: copy_isTemplate_(c) };
  });
}

function copy_share_(body, user) {
  return content_edit_(body, user, c => {
    if (copy_isTemplate_(c)) return { ok: true, shared: true, template: true }; // เทมเพลตของโรงเรียน ครูเจ้าของยกเลิกเองไม่ได้
    c.shared = body.shared === true;
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true, shared: copy_isShared_(c) };
  });
}

// วิชาที่คัดลอกได้: ของตัวเอง และที่ครูท่านอื่นแชร์ไว้
function copy_sources_(user) {
  const courses = db_rows_('Courses');
  const brief = c => ({
    courseId: c.courseId, title: String(c.title), term: String(c.term), teacherName: String(c.teacherName),
    units: content_units_(c.courseId).length, works: work_list_(c.courseId).length
  });
  return {
    ok: true,
    mine: courses.filter(c => String(c.ownerEmail) === user.email).map(brief),
    templates: courses.filter(c => copy_isTemplate_(c) && String(c.ownerEmail) !== user.email).map(brief),
    shared: courses.filter(c => String(c.ownerEmail) !== user.email && content_true_(c.shared)).map(brief),
    starter: { units: COPY_STARTER.units.length, works: COPY_STARTER.units.reduce((n, u) => n + u.items.filter(i => i.work).length, 0) }
  };
}

function copy_course_(body, user) {
  if (body.courseId === 'starter') return copy_starter_(body, user);
  return db_lock_(() => {
    const src = db_rows_('Courses').find(r => r.courseId === body.courseId);
    if (!copy_allowed_(src, user)) return { ok: false, error: 'ไม่พบวิชานี้ หรือเจ้าของยังไม่ได้แชร์' };
    const own = String(src.ownerEmail) === user.email, now = Date.now();
    const title = course_text_(body.title, 120) || course_text_('สำเนา ' + src.title, 120);
    const courseId = admin_id_('crs');
    let info = {};
    try { info = JSON.parse(src.info || '{}'); } catch (e) { info = {}; }
    if (!own) delete info.contact; // ช่องทางติดต่อเป็นของครูเจ้าของวิชา
    const cfg = grade_config_(src);
    cfg.announcedAt = 0;

    const unitMap = {}, workMap = {};
    const units = content_units_(src.courseId).map(u => {
      unitMap[u.unitId] = admin_id_('unit');
      return { unitId: unitMap[u.unitId], courseId: courseId, order: u.order, title: u.title, published: false, createdAt: now, updatedAt: now, weeks: u.weeks, hours: u.hours };
    });
    const works = work_list_(src.courseId).map(w => {
      workMap[w.workId] = admin_id_('work');
      return Object.assign({}, w, { workId: workMap[w.workId], courseId: courseId, dueAt: '', createdAt: now, updatedAt: now });
    });
    const items = [];
    content_items_(src.courseId).forEach(i => {
      if (!unitMap[i.unitId]) return;
      if (i.kind === 'work' && !workMap[i.refId]) return;
      items.push(Object.assign({}, i, {
        itemId: admin_id_('item'), unitId: unitMap[i.unitId], courseId: courseId, createdAt: now, updatedAt: now,
        refId: i.kind === 'work' ? workMap[i.refId] : '', liveAt: '', url: i.kind === 'live' ? '' : i.url
      }));
    });

    db_insert_('Courses', {
      courseId: courseId, ownerEmail: user.email, teacherName: course_text_(user.name, 120), title: title,
      code: String(src.code), term: course_text_(body.term, 20), rooms: '', description: String(src.description), color: String(src.color),
      joinCode: course_newCode_(db_rows_('Courses').map(c => String(c.joinCode))), open: true, approval: 'manual',
      createdAt: now, updatedAt: now, sequential: src.sequential, gradeConfig: grade_pack_(cfg), info: JSON.stringify(info), closedAt: '', shared: false
    });
    db_insertMany_('Units', units);
    db_insertMany_('Works', works);
    db_insertMany_('Items', items);
    return { ok: true, courseId: courseId, units: units.length, works: works.length, items: items.length };
  });
}

// ---------- วิชาตัวอย่างสำหรับครูที่เริ่มใหม่ ----------
// หน่วยเป็นฉบับร่าง ครูแก้ชื่อและเนื้อหาแล้วเผยแพร่เอง
const COPY_STARTER = {
  units: [
    { title: 'หน่วยที่ 1 ตัวอย่างบทเรียนและใบงาน', weeks: 2, items: [
      { kind: 'note', title: 'อ่านก่อนเริ่มเรียน', note: 'ข้อความนี้เป็นตัวอย่าง ครูพิมพ์คำแนะนำหรือเนื้อหาสั้น ๆ ให้นักเรียนอ่านก่อนทำงาน', required: true },
      { work: { title: 'ใบงานที่ 1 เล่าสิ่งที่ได้เรียนรู้', maxScore: 10, mode: 'submit', blocks: [
        { type: 'essay', text: 'เล่าสิ่งที่ได้เรียนรู้จากบทเรียน 3 ข้อ' },
        { type: 'photo', text: 'แนบรูปผลงานหรือสมุดบันทึก (ถ้ามี)' }] }, required: true }
    ] },
    { title: 'หน่วยที่ 2 ตัวอย่างงานปฏิบัติและแบบทดสอบ', weeks: 2, items: [
      { work: { title: 'ใบงานที่ 2 ตารางสรุปงานปฏิบัติ', maxScore: 10, mode: 'submit', blocks: [
        { type: 'table', text: 'บันทึกผลการปฏิบัติ', cols: ['สิ่งที่ทำ', 'ผลที่ได้'], rows: ['ขั้นที่ 1', 'ขั้นที่ 2', 'ขั้นที่ 3'] },
        { type: 'link', text: 'ลิงก์คลิปผลงาน (ถ้ามี)' }] }, required: true },
      { work: { title: 'แบบทดสอบท้ายหน่วย', maxScore: 4, mode: 'quiz', blocks: [
        { type: 'mcq', text: 'ข้อสอบตัวอย่าง: ข้อใดคือตัวเลือกที่ถูกต้อง', points: 1, options: ['ตัวเลือก ก (ถูก)', 'ตัวเลือก ข', 'ตัวเลือก ค'], correct: 0 },
        { type: 'tf', text: 'ข้อความตัวอย่างนี้ถูกต้อง', points: 1, correct: true },
        { type: 'fill', text: 'เติมคำว่า "คิด" ในช่องว่าง: คุณ____', points: 1, answers: ['คิด'] },
        { type: 'match', text: 'จับคู่ตัวอย่าง', points: 1, pairs: [{ left: 'ครู', right: 'ผู้สอน' }, { left: 'นักเรียน', right: 'ผู้เรียน' }] }] }, required: true }
    ] }
  ]
};

function copy_starter_(body, user) {
  const made = course_create_({ title: course_text_(body.title, 120) || 'วิชาตัวอย่าง', term: body.term }, user);
  if (!made.ok) return made;
  const courseId = made.courseId, fail = r => { if (!r.ok) throw new Error(r.error); return r; };
  try {
    COPY_STARTER.units.forEach(u => {
      fail(content_saveUnit_({ courseId: courseId, title: u.title, weeks: u.weeks, published: false }, user));
      const unit = content_units_(courseId).filter(x => String(x.title) === u.title).pop();
      u.items.forEach(i => {
        if (i.work) {
          const w = fail(work_save_(Object.assign({ courseId: courseId, published: true }, i.work), user));
          fail(content_saveItem_({ courseId: courseId, unitId: unit.unitId, kind: 'work', refId: w.workId, required: i.required === true }, user));
        } else fail(content_saveItem_({ courseId: courseId, unitId: unit.unitId, kind: i.kind, title: i.title, note: i.note, required: i.required === true }, user));
      });
    });
  } catch (err) {
    db_lock_(() => { ['Units', 'Items', 'Works'].forEach(n => db_keep_(n, r => r.courseId !== courseId)); db_keep_('Courses', r => r.courseId !== courseId); });
    return { ok: false, error: 'สร้างวิชาตัวอย่างไม่สำเร็จ: ' + err.message };
  }
  return { ok: true, courseId: courseId, units: COPY_STARTER.units.length, works: COPY_STARTER.units.reduce((n, u) => n + u.items.filter(i => i.work).length, 0), items: 0 };
}
