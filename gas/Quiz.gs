// แบบทดสอบ: ทำได้ครั้งเดียว ระบบตรวจให้ เฉลยไม่ออกจากหลังบ้านจนกว่าครูจะเปิด
const QUIZ_TYPES = ['mcq', 'tf', 'fill', 'match'];
const QUIZ_GRACE_MS = 60000;

function quiz_json_(s, fallback) { try { return JSON.parse(s) || fallback; } catch (e) { return fallback; } }
function quiz_settings_(w) {
  const s = quiz_json_(w.settings, {});
  return {
    minutes: plan_int_(s.minutes, 300), leave: ['strict', 'limit', 'warn'].indexOf(s.leave) >= 0 ? s.leave : 'limit',
    maxLeaves: plan_int_(s.maxLeaves, 10) || 2, shuffle: s.shuffle !== false, showKey: s.showKey === true
  };
}

// ตรวจข้อสอบจากฟอร์มครู คืน {error} หรือ {blocks, max}
function quiz_blocks_(list) {
  if (!Array.isArray(list) || !list.length) return { error: 'เพิ่มคำถามอย่างน้อย 1 ข้อ' };
  if (list.length > 100) return { error: 'ใส่ได้ไม่เกิน 100 ข้อ' };
  const used = {}, out = [];
  let max = 0;
  for (let n = 0; n < list.length; n++) {
    const q = list[n] || {}, at = 'ข้อ ' + (n + 1) + ': ';
    const type = QUIZ_TYPES.indexOf(q.type) >= 0 ? q.type : '';
    const text = String(q.text || '').replace(/\r/g, '').trim().slice(0, 1000);
    const points = work_score_(q.points, 100);
    if (!type) return { error: at + 'ชนิดคำถามไม่ถูกต้อง' };
    if (!text) return { error: at + 'ใส่คำถาม' };
    if (!points) return { error: at + 'คะแนนต้องมากกว่า 0 และไม่เกิน 100' };
    const b = { id: blocks_id_(q.id, used), type: type, text: text, points: points };
    const clean = v => String(v === undefined || v === null ? '' : v).trim().slice(0, 300);
    if (type === 'mcq') {
      b.options = (Array.isArray(q.options) ? q.options : []).map(clean);
      if (b.options.length < 2 || b.options.length > 6 || b.options.some(o => !o)) return { error: at + 'ใส่ตัวเลือก 2 ถึง 6 ตัว ห้ามเว้นว่าง' };
      b.correct = Number(q.correct);
      if (!(q.correct !== '' && q.correct !== null && b.options[b.correct] !== undefined)) return { error: at + 'เลือกตัวเลือกที่ถูก' };
    } else if (type === 'tf') {
      if (typeof q.correct !== 'boolean') return { error: at + 'เลือกว่าถูกหรือผิด' };
      b.correct = q.correct;
    } else if (type === 'fill') {
      b.answers = (Array.isArray(q.answers) ? q.answers : []).map(clean).filter(Boolean).slice(0, 10);
      if (!b.answers.length) return { error: at + 'ใส่คำตอบที่ถูกอย่างน้อย 1 คำ' };
    } else {
      b.pairs = (Array.isArray(q.pairs) ? q.pairs : []).map(p => ({ left: clean(p && p.left), right: clean(p && p.right) })).filter(p => p.left || p.right);
      if (b.pairs.length < 2 || b.pairs.length > 10 || b.pairs.some(p => !p.left || !p.right)) return { error: at + 'ใส่คู่ที่ครบ 2 ถึง 10 คู่' };
    }
    if (q.free === true) b.free = true; // ครูให้คะแนนข้อนี้ทุกคน (ตั้งตอนตรวจใหม่)
    max += points;
    out.push(b);
  }
  if (JSON.stringify(out).length > 45000) return { error: 'ข้อสอบยาวเกินไป แบ่งเป็นหลายชุด' };
  return { blocks: out, max: work_round_(max) };
}

// สลับแบบคงที่ต่อการทำหนึ่งครั้ง (เปิดใหม่ลำดับเดิม)
function quiz_perm_(n, seed) {
  let x = 2166136261;
  for (let i = 0; i < seed.length; i++) x = Math.imul(x ^ seed.charCodeAt(i), 16777619);
  x = (x >>> 0) || 1;
  const a = [];
  for (let i = 0; i < n; i++) a.push(i);
  for (let i = n - 1; i > 0; i--) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    const j = x % (i + 1), t = a[i];
    a[i] = a[j]; a[j] = t;
  }
  return a;
}
function quiz_order_(n, shuffle, seed) { return shuffle ? quiz_perm_(n, seed) : Array.from({ length: n }, (_, i) => i); }

// คำถามสำหรับนักเรียน: ไม่มีเฉลย ; ตำแหน่งที่แสดงคือคำตอบที่ส่งกลับมา
function quiz_questions_(blocks, set, seed) {
  return quiz_order_(blocks.length, set.shuffle, seed).map(i => {
    const b = blocks[i], q = { id: b.id, type: b.type, text: b.text, points: b.points };
    if (b.type === 'mcq') q.options = quiz_order_(b.options.length, set.shuffle, seed + b.id).map(k => b.options[k]);
    if (b.type === 'match') {
      q.lefts = b.pairs.map(p => p.left);
      q.rights = quiz_perm_(b.pairs.length, seed + b.id).map(k => b.pairs[k].right); // คอลัมน์ขวาสลับเสมอ
    }
    return q;
  });
}

// รับเฉพาะคำตอบที่รูปแบบตรงกับข้อ
function quiz_clean_(blocks, answers) {
  const out = {}, a = answers && typeof answers === 'object' ? answers : {};
  const index = (v, n) => typeof v === 'number' && v >= 0 && v < n && v === Math.floor(v);
  blocks.forEach(b => {
    const v = a[b.id];
    if (b.type === 'mcq' && index(v, b.options.length)) out[b.id] = v;
    else if (b.type === 'tf' && typeof v === 'boolean') out[b.id] = v;
    else if (b.type === 'fill' && typeof v === 'string' && v.trim()) out[b.id] = v.slice(0, 200);
    else if (b.type === 'match' && Array.isArray(v)) out[b.id] = b.pairs.map((p, i) => index(v[i], b.pairs.length) ? v[i] : null);
  });
  return out;
}

// ผลรายข้อ: คะแนนที่ได้ คำตอบของนักเรียน และเฉลยในรูปข้อความ
function quiz_mark_(blocks, answers, set, seed) {
  const norm = s => String(s).trim().replace(/\s+/g, ' ').toLowerCase();
  return quiz_order_(blocks.length, set.shuffle, seed).map(i => {
    const b = blocks[i], v = answers[b.id];
    let part = 0, yours = '', correct = '';
    if (b.type === 'mcq') {
      const pick = v === undefined ? -1 : quiz_order_(b.options.length, set.shuffle, seed + b.id)[v];
      yours = pick >= 0 ? b.options[pick] : '';
      correct = b.options[b.correct];
      part = pick === b.correct ? 1 : 0;
    } else if (b.type === 'tf') {
      const word = x => x ? 'ถูก' : 'ผิด';
      yours = v === undefined ? '' : word(v);
      correct = word(b.correct);
      part = v === b.correct ? 1 : 0;
    } else if (b.type === 'fill') {
      yours = v || '';
      correct = b.answers.join(' หรือ ');
      part = v !== undefined && b.answers.some(x => norm(x) === norm(v)) ? 1 : 0;
    } else {
      const perm = quiz_perm_(b.pairs.length, seed + b.id);
      const got = b.pairs.map((p, k) => v && v[k] !== null && v[k] !== undefined ? b.pairs[perm[v[k]]].right : '');
      yours = b.pairs.map((p, k) => p.left + ' = ' + (got[k] || '–')).join('\n');
      correct = b.pairs.map(p => p.left + ' = ' + p.right).join('\n');
      part = got.filter((g, k) => g === b.pairs[k].right).length / b.pairs.length;
    }
    if (b.free) part = 1; // ครูให้คะแนนข้อนี้ทุกคน
    return { id: b.id, text: b.text, type: b.type, points: b.points, got: work_round_(b.points * part), yours: yours, correct: correct };
  });
}

function quiz_find_(workId, email) { return db_rows_('Submissions').find(s => s.workId === workId && String(s.email) === email); }
function quiz_detail_(s) { return quiz_json_(s && s.detail, {}); }
function quiz_deadline_(set, d) { return set.minutes ? Number(d.startedAt) + set.minutes * 60000 : 0; }

// ปิดการทำและให้คะแนน (เรียกภายใน db_lock_ เท่านั้น)
function quiz_finish_(s, w, answers, reason) {
  const set = quiz_settings_(w), d = quiz_detail_(s), now = Date.now();
  const score = work_round_(quiz_mark_(work_blocks_(w), answers, set, String(d.seed)).reduce((n, r) => n + r.got, 0));
  const due = plan_workDues_(w.courseId, String(s.email))[w.workId] || String(w.dueAt);
  d.reason = reason;
  Object.assign(s, {
    status: 'graded', score: score, answers: JSON.stringify(answers), detail: JSON.stringify(d), photos: '[]',
    submittedAt: now, gradedAt: now, updatedAt: now, isLate: !!due && now > Date.parse(due.replace(' ', 'T') + ':00+07:00')
  });
  db_update_('Submissions', s._row, s);
}

function quiz_result_(s, w) {
  const set = quiz_settings_(w), d = quiz_detail_(s);
  const res = {
    ok: true, done: true, score: s.score === '' ? '' : Number(s.score), maxScore: Number(w.maxScore), title: String(w.title),
    reason: String(d.reason || ''), leaves: (d.leaves || []).length, showKey: set.showKey
  };
  if (set.showKey && d.seed) res.review = quiz_mark_(work_blocks_(w), quiz_json_(s.answers, {}), set, String(d.seed));
  return res;
}

// งานแบบทดสอบที่นักเรียนคนนี้เข้าถึงได้
function quiz_open_(body, user) {
  const c = content_enrolled_(body.courseId, user);
  const w = c && work_list_(c.courseId).find(r => r.workId === body.workId && r.mode === 'quiz');
  return w ? { c: c, w: w } : null;
}
const QUIZ_GONE = { ok: false, error: 'ไม่พบแบบทดสอบนี้' };

// เริ่ม หรือกลับมาทำต่อ (ครั้งเดิม ลำดับเดิม คำตอบที่บันทึกไว้)
function quiz_start_(body, user) {
  const x = quiz_open_(body, user);
  if (!x) return QUIZ_GONE;
  const w = x.w;
  const visible = content_true_(w.published) && !content_hiddenWorks_(x.c, user.email)[w.workId];
  return db_lock_(() => {
    let s = quiz_find_(w.workId, user.email);
    if (s && work_hasScore_(s)) return quiz_result_(s, w);
    if (!visible) return { ok: false, error: 'แบบทดสอบนี้ยังไม่เปิดให้ทำ' };
    // คนที่กำลังทำค้างอยู่ตอนปิดวิชา ทำต่อจนส่งได้
    if ((!s || s.status !== 'doing') && course_locked_(x.c, user.email)) return { ok: false, error: COURSE_CLOSED };
    const set = quiz_settings_(w), now = Date.now();
    let d = quiz_detail_(s);
    if (!s || s.status !== 'doing') {
      d = { seed: Utilities.getUuid(), startedAt: now, leaves: [], resumes: 0, history: d.history || [] };
      const data = { status: 'doing', score: '', answers: '{}', detail: JSON.stringify(d), photos: '[]', note: '', feedback: '', isLate: false, submittedAt: '', gradedAt: '', updatedAt: now };
      if (s) db_update_('Submissions', s._row, Object.assign(s, data));
      else db_insert_('Submissions', Object.assign({ subId: admin_id_('sub'), workId: w.workId, courseId: x.c.courseId, email: user.email }, data));
      s = quiz_find_(w.workId, user.email);
    } else {
      const end = quiz_deadline_(set, d);
      if (end && now >= end) {
        quiz_finish_(s, w, quiz_json_(s.answers, {}), 'time');
        return quiz_result_(s, w);
      }
      d.resumes = (d.resumes || 0) + 1;
      db_update_('Submissions', s._row, Object.assign(s, { detail: JSON.stringify(d), updatedAt: now }));
    }
    const end = quiz_deadline_(set, d);
    return {
      ok: true, done: false, attempt: d.startedAt, title: String(w.title), detail: String(w.detail), maxScore: Number(w.maxScore),
      questions: quiz_questions_(work_blocks_(w), set, String(d.seed)), answers: quiz_json_(s.answers, {}),
      remaining: end ? end - now : null, leaves: d.leaves.length, leave: set.leave, maxLeaves: set.maxLeaves
    };
  });
}

// บันทึกร่าง (kind=save) บันทึกการออกจากหน้า (leave) หรือส่ง (submit)
function quiz_act_(kind, body, user) {
  const x = quiz_open_(body, user);
  if (!x) return QUIZ_GONE;
  const w = x.w;
  return db_lock_(() => {
    const s = quiz_find_(w.workId, user.email);
    if (s && work_hasScore_(s)) return quiz_result_(s, w);
    if (!s || s.status !== 'doing') return { ok: false, error: 'ยังไม่ได้เริ่มทำ หรือครูเปิดให้เริ่มใหม่ กรุณาโหลดหน้าใหม่' };
    const set = quiz_settings_(w), d = quiz_detail_(s), now = Date.now(), end = quiz_deadline_(set, d);
    // เลยเวลาแล้ว ใช้คำตอบที่บันทึกไว้ก่อนหมดเวลาเท่านั้น
    if (end && now > end + QUIZ_GRACE_MS) {
      quiz_finish_(s, w, quiz_json_(s.answers, {}), 'time');
      return quiz_result_(s, w);
    }
    const answers = body.answers ? quiz_clean_(work_blocks_(w), body.answers) : quiz_json_(s.answers, {});
    s.answers = JSON.stringify(answers);
    s.updatedAt = now;
    if (kind === 'submit') {
      quiz_finish_(s, w, answers, end && now >= end ? 'time' : 'sent');
      return quiz_result_(s, w);
    }
    if (kind === 'leave') {
      const id = String(body.leaveId || '').slice(0, 40);
      d.leaves = d.leaves || [];
      if (!id || !d.leaves.some(l => l.id === id)) d.leaves.push({ id: id, at: now });
      if (d.leaves.length > 50) d.leaves = d.leaves.slice(-50);
      s.detail = JSON.stringify(d);
      const limit = set.leave === 'strict' ? 1 : set.leave === 'limit' ? set.maxLeaves : Infinity;
      if (d.leaves.length >= limit) {
        quiz_finish_(s, w, answers, 'leave');
        return quiz_result_(s, w);
      }
    }
    db_update_('Submissions', s._row, s);
    return { ok: true, done: false, leaves: (d.leaves || []).length };
  });
}

// นักเรียนดูผลหลังส่ง
function quiz_view_(body, user) {
  const x = quiz_open_(body, user);
  const s = x && quiz_find_(x.w.workId, user.email);
  return s && work_hasScore_(s) ? quiz_result_(s, x.w) : QUIZ_GONE;
}

// ครู: finish = ส่งแทนด้วยคำตอบที่บันทึกไว้ ; reset = เปิดให้ทำใหม่ ; key = เปิด/ปิดเฉลย
function quiz_control_(body, user) {
  return content_edit_(body, user, c => {
    const w = work_list_(c.courseId).find(r => r.workId === body.workId && r.mode === 'quiz');
    if (!w) return QUIZ_GONE;
    if (body.cmd === 'key') {
      const set = quiz_settings_(w);
      set.showKey = body.show === true;
      db_update_('Works', w._row, Object.assign(w, { settings: JSON.stringify(set), updatedAt: Date.now() }));
      return { ok: true };
    }
    const e = work_roster_(c.courseId).find(r => r.enrollId === body.enrollId);
    const s = e && quiz_find_(w.workId, String(e.email));
    if (!s) return { ok: false, error: 'นักเรียนคนนี้ยังไม่ได้เริ่มทำ' };
    if (body.cmd === 'finish') {
      if (s.status !== 'doing') return { ok: false, error: 'รายการนี้เปลี่ยนไปแล้ว กรุณาโหลดใหม่' };
      quiz_finish_(s, w, quiz_json_(s.answers, {}), 'teacher');
      return { ok: true };
    }
    if (body.cmd !== 'reset') return { ok: false, error: 'คำสั่งไม่ถูกต้อง' };
    if (course_locked_(c, String(e.email))) return { ok: false, error: 'วิชาปิดแล้ว เปิดให้ทำใหม่ได้เฉพาะคนที่ติด ร' };
    const d = quiz_detail_(s), now = Date.now();
    const history = (d.history || []).concat({ at: now, score: s.score === '' ? '' : Number(s.score), leaves: (d.leaves || []).length, reason: d.reason || '' }).slice(-5);
    db_update_('Submissions', s._row, Object.assign(s, {
      status: 'none', score: '', answers: '', detail: JSON.stringify({ history: history }), submittedAt: '', gradedAt: '', isLate: false, updatedAt: now
    }));
    return { ok: true };
  });
}

// ปิดรายการที่หมดเวลาแล้วแต่นักเรียนไม่ได้กลับมา (ครูเปิดดูผล)
function quiz_sweep_(w) {
  const set = quiz_settings_(w);
  if (!set.minutes) return;
  const late = () => db_rows_('Submissions').filter(s => s.workId === w.workId && s.status === 'doing' && Date.now() > quiz_deadline_(set, quiz_detail_(s)) + QUIZ_GRACE_MS);
  if (!late().length) return;
  db_lock_(() => {
    late().forEach(s => quiz_finish_(s, w, quiz_json_(s.answers, {}), 'time'));
    return { ok: true };
  });
}

// สรุปการทำของนักเรียนหนึ่งคนสำหรับครู
function quiz_attempt_(s) {
  const d = quiz_detail_(s);
  return {
    leaves: (d.leaves || []).length, resumes: d.resumes || 0, reason: String(d.reason || ''), tries: (d.history || []).length,
    minutes: d.startedAt && s.submittedAt !== '' ? Math.max(1, Math.round((Number(s.submittedAt) - d.startedAt) / 60000)) : 0
  };
}

// ครู: แก้เฉลยแล้วตรวจใหม่ทั้งห้อง ; keys = {รหัสข้อ: {correct} หรือ {answers} หรือ {free:true}}
// แก้ได้เฉพาะเฉลยของปรนัย ถูกผิด เติมคำ ; ข้อจับคู่ให้คะแนนทุกคนได้อย่างเดียว (คำถามและตัวเลือกคงเดิม)
function quiz_regrade_(body, user) {
  const keys = body.keys && typeof body.keys === 'object' ? body.keys : {};
  return content_edit_(body, user, c => {
    const w = work_list_(c.courseId).find(r => r.workId === body.workId && r.mode === 'quiz');
    if (!w) return QUIZ_GONE;
    if (course_isClosed_(c)) return { ok: false, error: 'วิชาปิดแล้ว เปิดวิชาก่อนจึงตรวจใหม่ได้' };
    if (result_locked_(c)) return RESULT_LOCKED;
    const before = work_blocks_(w), after = JSON.parse(JSON.stringify(before));
    for (const b of after) {
      const k = keys[b.id];
      if (!k) continue;
      if (k.free === true) b.free = true; else if (k.free === false) delete b.free;
      if (b.type === 'mcq' && k.correct !== undefined) {
        if (typeof k.correct !== 'number' || b.options[k.correct] === undefined) return { ok: false, error: 'เลือกตัวเลือกที่ถูกให้ครบ' };
        b.correct = k.correct;
      } else if (b.type === 'tf' && k.correct !== undefined) {
        if (typeof k.correct !== 'boolean') return { ok: false, error: 'เลือกว่าถูกหรือผิด' };
        b.correct = k.correct;
      } else if (b.type === 'fill' && k.answers !== undefined) {
        const list = (Array.isArray(k.answers) ? k.answers : []).map(v => String(v).trim().slice(0, 300)).filter(Boolean).slice(0, 10);
        if (!list.length) return { ok: false, error: 'ใส่คำตอบที่ถูกอย่างน้อย 1 คำ' };
        b.answers = list;
      }
    }
    const set = quiz_settings_(w);
    const total = (blocks, s, d) => work_round_(quiz_mark_(blocks, quiz_json_(s.answers, {}), set, String(d.seed)).reduce((n, r) => n + r.got, 0));
    let changed = 0, kept = 0;
    db_rows_('Submissions').filter(s => s.workId === w.workId && work_hasScore_(s)).forEach(s => {
      const d = quiz_detail_(s);
      if (!d.seed) return;
      // คะแนนที่ครูแก้เองไว้ ไม่ทับ
      if (Number(s.score) !== total(before, s, d)) { kept++; return; }
      const score = total(after, s, d);
      if (score === Number(s.score)) return;
      changed++;
      db_update_('Submissions', s._row, Object.assign(s, { score: score, updatedAt: Date.now() }));
    });
    db_update_('Works', w._row, Object.assign(w, { blocks: JSON.stringify(after), updatedAt: Date.now() }));
    return { ok: true, changed: changed, kept: kept };
  });
}
