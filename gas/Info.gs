// ข้อมูลรายวิชา: ชื่อ รหัส ภาคเรียน ห้อง อยู่ในคอลัมน์เดิมของ Courses ; ที่เหลือเก็บรวมในคอลัมน์ info
const INFO_TEXT = { learningArea: 80, level: 40, courseType: 40, about: 4000, outcomes: 6000, assessment: 4000, competencies: 2000, materials: 2000, contact: 1000 };
const INFO_NUMBER = { credits: [10, 'หน่วยกิต'], hours: [500, 'ชั่วโมงทั้งรายวิชา'] };
const INFO_COLUMNS = { title: 120, code: 20, term: 20, rooms: 80 };

function info_read_(c) {
  try { return JSON.parse(c.info || '{}') || {}; } catch (e) { return {}; }
}

// สิ่งที่แสดงให้อ่าน: ข้อมูลที่ครูกรอก และสัดส่วนคะแนนจากหน้าคะแนน
function info_view_(c) {
  const saved = info_read_(c), out = {};
  Object.keys(INFO_TEXT).concat(Object.keys(INFO_NUMBER)).forEach(k => { out[k] = saved[k] === undefined ? '' : saved[k]; });
  if (!out.about) out.about = String(c.description || '');
  const cfg = grade_config_(c);
  out.weights = cfg.categories.map(x => ({ name: String(x.name), weight: Number(x.weight) }));
  return out;
}

function info_get_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const unitHours = content_units_(c.courseId).reduce((n, u) => n + (Number(u.hours) || 0), 0);
  return { ok: true, course: Object.assign(course_view_(c), { shared: copy_isShared_(c), template: copy_isTemplate_(c) }), info: info_view_(c), unitHours: unitHours };
}

function info_save_(body, user) {
  const data = body.info || {};
  const title = course_text_(data.title, INFO_COLUMNS.title);
  if (!title) return { ok: false, error: 'ใส่ชื่อวิชา' };
  const saved = {};
  Object.keys(INFO_TEXT).forEach(k => { saved[k] = String(data[k] || '').replace(/\r/g, '').trim().slice(0, INFO_TEXT[k]); });
  for (const k of Object.keys(INFO_NUMBER)) {
    const raw = String(data[k] === undefined ? '' : data[k]).trim(), n = Number(raw);
    if (raw && !(n > 0 && n <= INFO_NUMBER[k][0] && n * 2 === Math.round(n * 2))) {
      return { ok: false, error: INFO_NUMBER[k][1] + 'ต้องเป็นตัวเลขมากกว่า 0 และไม่เกิน ' + INFO_NUMBER[k][0] + ' (ทีละ 0.5)' };
    }
    saved[k] = raw ? n : '';
  }
  return db_lock_(() => {
    const c = course_own_(body.courseId, user);
    if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
    Object.keys(INFO_COLUMNS).forEach(k => { c[k] = course_text_(data[k], INFO_COLUMNS[k]); });
    // คำอธิบายย้ายมาอยู่ใน info แล้ว ลบของเดิมเพื่อไม่ให้กลับมาเมื่อครูล้างช่อง
    c.description = '';
    c.info = JSON.stringify(saved);
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true, course: course_view_(c) };
  });
}
