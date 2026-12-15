// คัดลอกวิชา และแชร์โครงสร้างวิชาให้ครูท่านอื่นคัดลอก
// คัดลอก: หน่วย รายการ ใบงาน/แบบทดสอบ เกณฑ์คะแนน ข้อมูลรายวิชา (ไม่คัดลอกนักเรียน คำตอบ คะแนน ประกาศ)
// หน่วยทั้งหมดเป็นฉบับร่างเพื่อให้ครูตรวจก่อนเผยแพร่ ; ล้างกำหนดส่งและวันนัดหมายเพราะผูกกับภาคเรียนเดิม

function copy_allowed_(c, user) {
  return !!c && (String(c.ownerEmail) === user.email || content_true_(c.shared));
}

function copy_share_(body, user) {
  return content_edit_(body, user, c => {
    c.shared = body.shared === true;
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true, shared: content_true_(c.shared) };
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
    shared: courses.filter(c => String(c.ownerEmail) !== user.email && content_true_(c.shared)).map(brief)
  };
}

function copy_course_(body, user) {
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
