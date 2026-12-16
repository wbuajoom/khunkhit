// ใบงานที่มอบหมาย การส่งภาพ และการตรวจ
// ภาพเก็บในโฟลเดอร์ Drive ส่วนตัวของเจ้าของระบบ เปิดดูได้ผ่านคำสั่ง photo ที่ตรวจสิทธิ์เท่านั้น

const PHOTO_MAX = 5;
const PHOTO_MAX_BYTES = 1500000;

function work_round_(n) { return Math.round(n * 100) / 100; }
function work_score_(v, max) {
  const n = Number(v);
  return v !== '' && v !== null && typeof v !== 'boolean' && isFinite(n) && n >= 0 && n <= max ? work_round_(n) : null;
}
function work_hasScore_(s) { return !!s && s.score !== '' && s.status === 'graded'; }
function work_photos_(s) { try { return JSON.parse(s.photos || '[]'); } catch (e) { return []; } }
function work_list_(courseId) {
  return db_rows_('Works').filter(w => w.courseId === courseId).sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
}
// งานที่นับคะแนนหรือไม่ : ว่าง/ไม่ระบุ = นับ (งานเก่าทั้งหมด) ; false = ไม่นับ เช่น สอบก่อนเรียน
function work_graded_(w) { return !(w.graded === false || String(w.graded).toLowerCase() === 'false'); }

function work_view_(w) {
  return {
    workId: w.workId, title: String(w.title), detail: String(w.detail), maxScore: Number(w.maxScore), dueAt: String(w.dueAt),
    categoryId: String(w.categoryId), mode: String(w.mode), published: content_true_(w.published), counted: work_graded_(w)
  };
}
// แบบทดสอบ: บอกจำนวนข้อและกติกา (ไม่มีคำถามหรือเฉลย)
function work_brief_(w) {
  const view = work_view_(w);
  if (w.mode === 'quiz') view.quiz = Object.assign(quiz_settings_(w), { count: work_blocks_(w).length });
  return view;
}
function work_sub_(s) {
  return s ? {
    subId: s.subId, status: String(s.status), note: String(s.note), photoCount: work_photos_(s).length,
    score: s.score === '' ? '' : Number(s.score), feedback: String(s.feedback), isLate: content_true_(s.isLate),
    hasContent: work_photos_(s).length > 0 || Object.keys(work_answers_(s)).length > 0,
    submittedAt: s.submittedAt === '' ? '' : Number(s.submittedAt)
  } : null;
}
function work_roster_(courseId) {
  return db_rows_('Enrollments').filter(e => e.courseId === courseId && e.status === 'approved')
    .sort((a, b) => String(a.classRoom).localeCompare(String(b.classRoom)) || Number(a.number) - Number(b.number));
}

// ---------- ครู ----------

function work_teacherList_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const emails = work_roster_(c.courseId).map(e => String(e.email));
  const subs = db_rows_('Submissions').filter(s => s.courseId === c.courseId && emails.indexOf(String(s.email)) >= 0);
  return {
    ok: true,
    course: course_view_(c), categories: grade_config_(c).categories, students: emails.length,
    works: work_list_(c.courseId).map(w => Object.assign(work_brief_(w), {
      waiting: subs.filter(s => s.workId === w.workId && s.status === 'submitted').length,
      graded: subs.filter(s => s.workId === w.workId && work_hasScore_(s)).length
    }))
  };
}

// ตรวจข้อมูลงานจากฟอร์ม คืน {error} หรือ {data} ; ใช้ทั้งหน้างานและหน้าจัดเนื้อหา
function work_fields_(body, course) {
  const title = course_text_(body.title, 160);
  const mode = body.mode === 'manual' || body.mode === 'quiz' ? body.mode : 'submit';
  // หัวข้อในใบงาน/คำถามในแบบทดสอบ: ไม่ส่งมา = คงของเดิม
  let blocks, max = work_score_(body.maxScore, 1000);
  if (mode === 'quiz') {
    const q = quiz_blocks_(body.blocks);
    if (q.error) return q;
    blocks = q.blocks; max = q.max;
  } else if (mode === 'submit' && body.blocks !== undefined) {
    const s = sheet_blocks_(body.blocks);
    if (s.error) return s;
    blocks = s.blocks;
  } else if (mode === 'manual') blocks = [];
  const dueAt = body.dueAt ? content_when_(body.dueAt) : '';
  if (!title) return { error: 'ใส่ชื่องาน' };
  if (!max) return { error: 'คะแนนเต็มต้องมากกว่า 0 และไม่เกิน 1000' };
  if (body.dueAt && !dueAt) return { error: 'เลือกวันและเวลากำหนดส่งให้ถูกต้อง' };
  const data = {
    title: title, detail: String(body.detail || '').replace(/\r/g, '').trim().slice(0, 3000), maxScore: max, dueAt: dueAt,
    categoryId: grade_config_(course).categories.some(x => x.id === body.categoryId) ? body.categoryId : '',
    mode: mode, published: body.published === true, updatedAt: Date.now()
  };
  if (body.counted !== undefined) data.graded = body.counted !== false;
  if (blocks) data.blocks = blocks.length ? JSON.stringify(blocks) : '';
  if (mode === 'quiz') data.settings = JSON.stringify(quiz_settings_({ settings: JSON.stringify(body.settings || {}) }));
  return { data: data };
}

function work_insert_(courseId, data) {
  const workId = admin_id_('work');
  db_insert_('Works', Object.assign({ workId: workId, courseId: courseId, createdAt: Date.now() }, data));
  return workId;
}

function work_save_(body, user) {
  return content_edit_(body, user, c => {
    const f = work_fields_(body, c);
    if (f.error) return { ok: false, error: f.error };
    const data = f.data, max = data.maxScore;
    if (body.workId) {
      const w = work_list_(c.courseId).find(r => r.workId === body.workId);
      if (!w) return { ok: false, error: 'ไม่พบงานนี้' };
      if ((w.mode === 'quiz') !== (data.mode === 'quiz')) return { ok: false, error: 'เปลี่ยนใบงานกับแบบทดสอบสลับกันไม่ได้' };
      // มีคนเริ่มทำแล้ว ห้ามแก้หัวข้อ/คำถาม (คำตอบเดิมจะไม่ตรง)
      const started = db_rows_('Submissions').some(s => s.workId === w.workId && (s.status === 'doing' || work_files_(s).length || Object.keys(work_answers_(s)).length));
      if (started && data.blocks !== undefined && data.blocks !== String(w.blocks)) return { ok: false, error: 'มีนักเรียนทำแล้ว แก้คำถามหรือหัวข้อไม่ได้ (แก้ชื่อ กำหนดส่ง และการตั้งค่าได้)' };
      if (data.graded !== undefined && data.graded !== work_graded_(w) && result_locked_(c)) return RESULT_LOCKED;
      if (data.mode === 'quiz') data.settings = JSON.stringify(Object.assign(quiz_settings_(data), { showKey: quiz_settings_(w).showKey }));
      const over = db_rows_('Submissions').some(s => s.workId === w.workId && work_hasScore_(s) && Number(s.score) > max);
      if (over) return { ok: false, error: 'มีคะแนนที่ให้ไว้สูงกว่าคะแนนเต็มใหม่ แก้คะแนนนั้นก่อน' };
      db_update_('Works', w._row, Object.assign(w, data));
      return { ok: true, workId: w.workId };
    }
    return { ok: true, workId: work_insert_(c.courseId, data) };
  });
}

function work_delete_(body, user) {
  let files = [];
  const res = content_edit_(body, user, c => {
    if (!work_list_(c.courseId).some(w => w.workId === body.workId)) return { ok: false, error: 'ไม่พบงานนี้' };
    if (course_isClosed_(c)) return { ok: false, error: 'วิชาปิดแล้ว ลบงานไม่ได้ เปิดวิชาก่อน' };
    db_rows_('Submissions').filter(s => s.workId === body.workId).forEach(s => { files = files.concat(work_files_(s)); });
    db_remove_('Submissions', s => s.workId === body.workId);
    db_remove_('Items', i => i.courseId === c.courseId && i.refId === body.workId);
    db_remove_('Works', w => w.workId === body.workId);
    return { ok: true };
  });
  work_trash_(files);
  return res;
}

// งานหนึ่งชิ้น: นักเรียนทุกคนในห้องพร้อมสถานะ
function work_detail_(body, user) {
  const c = course_own_(body.courseId, user);
  const w = c && work_list_(c.courseId).find(r => r.workId === body.workId);
  if (!w) return { ok: false, error: 'ไม่พบงานนี้' };
  const quiz = w.mode === 'quiz';
  if (quiz) quiz_sweep_(w);
  const subs = db_rows_('Submissions').filter(s => s.workId === w.workId);
  const msgs = db_rows_('Messages').filter(m => m.workId === w.workId);
  let analysis = null;
  if (quiz) {
    const blocks = work_blocks_(w), set = quiz_settings_(w), agg = {};
    subs.filter(s => work_hasScore_(s) && quiz_detail_(s).seed).forEach(s => {
      quiz_mark_(blocks, work_answers_(s), set, String(quiz_detail_(s).seed)).forEach(m => {
        const a = agg[m.id] || (agg[m.id] = { n: 0, full: 0, got: 0, pts: 0 });
        a.n++; a.got += m.got; a.pts += m.points; if (m.got >= m.points) a.full++;
      });
    });
    analysis = blocks.map((b, i) => {
      const a = agg[b.id];
      return { no: i + 1, text: String(b.text), n: a ? a.n : 0, correctPct: a && a.n ? Math.round(a.full * 100 / a.n) : null };
    });
  }
  return {
    ok: true, chat: content_true_(c.chat), analysis: analysis, work: Object.assign(work_brief_(w), { blocks: work_blocks_(w) }),
    started: subs.some(s => s.status === 'doing' || Object.keys(work_answers_(s)).length > 0 || work_photos_(s).length > 0),
    students: work_roster_(c.courseId).map(e => {
      const s = subs.find(x => String(x.email) === String(e.email));
      const row = {
        enrollId: e.enrollId, name: String(e.name), studentId: String(e.studentId), classRoom: String(e.classRoom), number: String(e.number),
        sub: work_sub_(s),
        msgs: msgs.filter(m => String(m.studentEmail) === String(e.email)).length,
        msgUnread: msgs.filter(m => String(m.studentEmail) === String(e.email) && String(m.from) === 'student' && m.readAt === '').length
      };
      if (s && quiz) row.attempt = quiz_attempt_(s);
      // คำตอบรายคนส่งเฉพาะคนที่ครูกำลังเปิดดู
      if (s && body.enrollId === e.enrollId) {
        const d = quiz_detail_(s);
        if (!quiz) row.answers = work_answers_(s);
        else if (work_hasScore_(s) && d.seed) row.review = quiz_mark_(work_blocks_(w), work_answers_(s), quiz_settings_(w), String(d.seed));
      }
      return row;
    })
  };
}

// บันทึกคะแนน/ส่งคืน ทีละหลายคน: rows = [{enrollId, score, feedback?, decision?}]
function work_grade_(body, user) {
  const rows = Array.isArray(body.rows) ? body.rows.slice(0, 200) : [];
  if (!rows.length) return { ok: false, error: 'ไม่มีข้อมูลให้บันทึก' };
  return content_edit_(body, user, c => {
    const w = work_list_(c.courseId).find(r => r.workId === body.workId);
    if (!w) return { ok: false, error: 'ไม่พบงานนี้' };
    if (result_locked_(c)) return RESULT_LOCKED;
    const roster = work_roster_(c.courseId);
    const max = Number(w.maxScore), now = Date.now(), plan = [];
    for (const r of rows) {
      const e = roster.find(x => x.enrollId === r.enrollId);
      if (!e) return { ok: false, error: 'ไม่พบนักเรียนในห้องนี้' };
      if (course_isClosed_(c) && e.override !== 'ร') return { ok: false, error: 'วิชาปิดแล้ว แก้คะแนนได้เฉพาะคนที่ติด ร' };
      const returned = r.decision === 'returned';
      const clear = !returned && r.score === '';
      if (w.mode === 'quiz' && (returned || clear)) return { ok: false, error: 'แบบทดสอบส่งกลับหรือลบคะแนนไม่ได้ ใช้ "เปิดให้ทำใหม่"' };
      const score = returned || clear ? '' : work_score_(r.score, max);
      if (score === null) return { ok: false, error: 'คะแนนต้องอยู่ระหว่าง 0 ถึง ' + max };
      const feedback = r.feedback === undefined ? null : String(r.feedback).trim().slice(0, 500);
      if (returned && !feedback) return { ok: false, error: 'บอกนักเรียนว่าต้องแก้อะไรก่อนส่งคืน' };
      plan.push({ email: String(e.email), returned: returned, clear: clear, score: score, feedback: feedback });
    }
    plan.forEach(p => {
      const s = db_rows_('Submissions').find(x => x.workId === w.workId && String(x.email) === p.email);
      if (!s && p.clear) return;
      const has = !!s && (work_photos_(s).length > 0 || Object.keys(work_answers_(s)).length > 0);
      if (p.returned && !has) return;
      if (w.mode === 'quiz' && s && s.status === 'doing') return; // กำลังทำอยู่: ให้กด "ส่งแทน" ก่อน
      const status = p.returned ? 'returned' : p.clear ? (has ? 'submitted' : 'none') : 'graded';
      const data = { status: status, score: p.score, gradedAt: now, updatedAt: now };
      if (p.feedback !== null) data.feedback = p.feedback;
      if (s) db_update_('Submissions', s._row, Object.assign(s, data));
      else db_insert_('Submissions', Object.assign({
        subId: admin_id_('sub'), workId: w.workId, courseId: c.courseId, email: p.email, note: '', photos: '[]',
        submittedAt: '', isLate: false, feedback: ''
      }, data));
    });
    return { ok: true };
  });
}

// ---------- นักเรียน ----------

function work_mine_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  if (!c) return { ok: false, error: 'คุณยังไม่ได้อยู่ในวิชานี้' };
  const subs = db_rows_('Submissions').filter(s => s.courseId === c.courseId && String(s.email) === user.email);
  const hidden = content_hiddenWorks_(c, user.email);
  const dues = plan_workDues_(c.courseId, user.email);
  const unread = msg_unreadCounts_(c.courseId, user.email, 'teacher');
  const lastExt = {};
  db_rows_('Extensions').filter(x => x.courseId === c.courseId && String(x.email) === user.email).forEach(x => { lastExt[x.workId] = x; });
  const works = work_list_(c.courseId).filter(w => content_true_(w.published) && !hidden[w.workId]);
  let earned = 0, max = 0;
  const out = works.map(w => {
    const s = subs.find(x => x.workId === w.workId);
    if (work_hasScore_(s) && work_graded_(w)) { earned += Number(s.score); max += Number(w.maxScore); }
    const view = Object.assign(work_brief_(w), { sub: work_sub_(s) });
    // หัวข้อและคำตอบของใบงาน ส่งเฉพาะงานที่กำลังเปิด
    if (body.workId === w.workId && w.mode === 'submit') { view.blocks = work_blocks_(w); view.answers = work_answers_(s); }
    if (dues[w.workId]) view.dueAt = dues[w.workId];
    if (lastExt[w.workId]) view.ext = extend_view_(lastExt[w.workId]);
    view.chat = content_true_(c.chat); view.msgUnread = unread[w.workId] || 0;
    return view;
  });
  const res = { ok: true, color: String(c.color), works: out, earned: work_round_(earned), max: work_round_(max) };
  const cfg = grade_config_(c);
  if (cfg.showGrade || cfg.announcedAt || cfg.criteria.requireAll || cfg.criteria.submitPct !== null || cfg.criteria.scorePct !== null) {
    const row = grade_rows_(c, cfg.announcedAt > 0).rows.find(r => r.email === user.email);
    if (row && (cfg.showGrade || cfg.announcedAt)) res.grade = { total: row.total, result: row.result, announced: cfg.announcedAt > 0 };
    if (row && row.criteria) res.criteria = row.criteria;
  }
  return res;
}

function work_folder_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('PHOTO_FOLDER_ID');
  if (!id) {
    id = DriveApp.createFolder('KhunKhit-ภาพใบงาน').getId();
    props.setProperty('PHOTO_FOLDER_ID', id);
  }
  return DriveApp.getFolderById(id);
}

function work_trash_(ids) {
  ids.forEach(id => { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { console.error('trash: ' + e.message); } });
}

// รับเฉพาะ JPEG (หน้าเว็บย่อและแปลงให้ก่อนส่ง)
function work_jpeg_(b64) {
  if (typeof b64 !== 'string' || b64.length > PHOTO_MAX_BYTES * 4 / 3 + 8 || b64.indexOf('/9j/') !== 0) return null;
  try { return Utilities.base64Decode(b64); } catch (e) { return null; }
}

function work_submit_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  if (!c) return { ok: false, error: 'คุณยังไม่ได้อยู่ในวิชานี้' };
  const w = work_list_(c.courseId).find(r => r.workId === body.workId && content_true_(r.published));
  if (!w || w.mode !== 'submit' || content_hiddenWorks_(c, user.email)[w.workId]) return { ok: false, error: 'งานนี้ยังไม่เปิดให้ส่ง' };
  const find = () => db_rows_('Submissions').find(s => s.workId === w.workId && String(s.email) === user.email);
  const done = { ok: false, error: 'ครูตรวจงานนี้แล้ว ส่งใหม่ไม่ได้' };
  const before = find();
  if (work_hasScore_(before)) return done;
  if (course_locked_(c, user.email)) return { ok: false, error: COURSE_CLOSED };

  // ใบงานไม่มีหัวข้อ = ส่งภาพอย่างเดียว ; มีหัวข้อ = แนบภาพเฉพาะเมื่อมีหัวข้อรูป
  const blocks = work_blocks_(w);
  const wantPhotos = !blocks.length || blocks.some(b => b.type === 'photo');
  const photos = wantPhotos && Array.isArray(body.photos) ? body.photos : [];
  if (wantPhotos && (!photos.length || photos.length > PHOTO_MAX)) return { ok: false, error: 'แนบภาพ 1 ถึง ' + PHOTO_MAX + ' ภาพ' };
  const bytes = photos.map(work_jpeg_);
  if (bytes.some(b => !b)) return { ok: false, error: 'ภาพไม่ถูกต้องหรือใหญ่เกินไป' };
  const read = sheet_read_(blocks, body, before);
  if (read.error) return { ok: false, error: read.error };

  const prefix = w.workId + '_' + user.email.split('@')[0] + '_';
  const folder = bytes.length || read.uploads.length ? work_folder_() : null;
  const ids = bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', prefix + (i + 1) + '.jpg')).getId());
  const fresh = read.uploads.map(u => {
    const fileId = folder.createFile(Utilities.newBlob(u.bytes, u.mime, prefix + u.name)).getId();
    read.answers[u.blockId] = { fileId: fileId, name: u.name, mime: u.mime };
    return fileId;
  });
  let trash = ids.concat(fresh), res;
  try { res = db_lock_(() => {
    const old = find();
    if (work_hasScore_(old)) return done;
    const now = Date.now();
    const due = plan_workDues_(c.courseId, user.email)[w.workId] || String(w.dueAt);
    const data = {
      status: 'submitted', note: String(body.note || '').trim().slice(0, 500), photos: JSON.stringify(ids), score: '',
      answers: blocks.length ? JSON.stringify(read.answers) : '', submittedAt: now, updatedAt: now,
      isLate: !!due && now > Date.parse(due.replace(' ', 'T') + ':00+07:00')
    };
    const keep = ids.concat(Object.keys(read.answers).map(k => read.answers[k].fileId).filter(Boolean));
    trash = old ? work_files_(old).filter(id => keep.indexOf(id) < 0) : [];
    if (old) db_update_('Submissions', old._row, Object.assign(old, data));
    else db_insert_('Submissions', Object.assign({
      subId: admin_id_('sub'), workId: w.workId, courseId: c.courseId, email: user.email, feedback: '', gradedAt: '', detail: ''
    }, data));
    return { ok: true };
  }); } finally { work_trash_(trash); } // เข้าคิวไม่ได้ก็ไม่ทิ้งไฟล์ค้างไว้
  return res;
}

// ดูภาพ: เจ้าของงาน หรือครูเจ้าของวิชา
function work_photo_(body, user) {
  const s = db_rows_('Submissions').find(r => r.subId === body.subId);
  const allowed = s && (String(s.email) === user.email ? !!content_enrolled_(s.courseId, user) : user.isTeacher && !!course_own_(s.courseId, user));
  const id = allowed && work_photos_(s)[Number(body.index)];
  if (!id) return { ok: false, error: 'ไม่พบภาพ' };
  return { ok: true, data: Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()) };
}
