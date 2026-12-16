// เกณฑ์จบวิชา ประกาศผล และล็อกคะแนน (ครูผู้สอนกำหนดเองทั้งหมด ไม่มีเกณฑ์ขั้นต่ำของระบบ)

const RESULT_LOCKED = { ok: false, error: 'ประกาศผลและล็อกคะแนนแล้ว ยกเลิกประกาศก่อนจึงจะแก้ได้' };

function result_locked_(c) { return grade_config_(c).announcedAt > 0; }

// งานบังคับ = งานที่ครูใส่ในหน่วยแบบ "ต้องเรียนจึงจะจบหน่วย" (หน่วยที่เผยแพร่แล้วเท่านั้น)
function result_requiredWorks_(courseId) {
  const draft = content_draftWorks_(courseId), out = {};
  const free = {};
  work_list_(courseId).forEach(w => { if (!work_graded_(w)) free[w.workId] = true; }); // สอบก่อนเรียนไม่นับเป็นงานบังคับของเกณฑ์จบวิชา
  content_items_(courseId).forEach(i => {
    if (i.kind === 'work' && content_true_(i.required) && !draft[i.refId] && !free[i.refId]) out[i.refId] = true;
  });
  return Object.keys(out);
}

function result_clean_(x) {
  x = x && typeof x === 'object' ? x : {};
  const pct = v => (v === null || v === undefined || v === '') ? null : Number(v);
  return { submitPct: pct(x.submitPct), scorePct: pct(x.scorePct), requireAll: x.requireAll === true };
}

function result_valid_(k) {
  return [k.submitPct, k.scorePct].every(v => v === null || (v >= 1 && v <= 100));
}

function result_any_(k) { return k.submitPct !== null || k.scorePct !== null || k.requireAll; }

// ประเมินนักเรียนทุกคนในวิชา คืน { email: { pass, checks:[{key,label,ok,have,need}] } }
function result_eval_(c, cfg, totals) {
  const k = cfg.criteria, out = {};
  if (!result_any_(k)) return out;
  const draft = content_draftWorks_(c.courseId);
  const all = work_list_(c.courseId).filter(w => content_true_(w.published) && !draft[w.workId] && work_graded_(w));
  const required = result_requiredWorks_(c.courseId);
  const subs = db_rows_('Submissions').filter(s => s.courseId === c.courseId && (s.status === 'submitted' || s.status === 'graded'));
  work_roster_(c.courseId).forEach(e => {
    const email = String(e.email);
    const mine = {};
    subs.forEach(s => { if (String(s.email) === email) mine[s.workId] = true; });
    const checks = [];
    if (k.submitPct !== null) {
      const have = all.length ? Math.floor(all.filter(w => mine[w.workId]).length * 100 / all.length + 1e-9) : 100;
      checks.push({ key: 'submit', label: 'ส่งงานอย่างน้อย ' + k.submitPct + '%', ok: have >= k.submitPct, have: have, need: k.submitPct });
    }
    if (k.scorePct !== null) {
      const have = totals[email] === null || totals[email] === undefined ? 0 : totals[email];
      checks.push({ key: 'score', label: 'คะแนนรวมอย่างน้อย ' + k.scorePct + '%', ok: have >= k.scorePct, have: have, need: k.scorePct });
    }
    if (k.requireAll) {
      const miss = required.filter(id => !mine[id]).length;
      checks.push({ key: 'required', label: 'ส่งงานบังคับครบ (' + required.length + ' ชิ้น)', ok: miss === 0, have: required.length - miss, need: required.length });
    }
    out[email] = { pass: checks.every(x => x.ok), checks: checks };
  });
  return out;
}

// ประกาศผล (announce=true) หรือยกเลิกประกาศ
function result_announce_(body, user) {
  return content_edit_(body, user, c => {
    const cfg = grade_config_(c), on = body.announce === true;
    if (on && cfg.announcedAt) return { ok: false, error: 'ประกาศผลไปแล้ว' };
    if (!on && !cfg.announcedAt) return { ok: false, error: 'ยังไม่ได้ประกาศผล' };
    cfg.announcedAt = on ? Date.now() : 0;
    c.gradeConfig = grade_pack_(cfg);
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    if (on) mail_results_(c, grade_rows_(c, true).rows);
    return { ok: true, announcedAt: cfg.announcedAt };
  });
}

// ตั้ง "ร" ให้ทุกคนที่ยังไม่ผ่านเกณฑ์และยังไม่ได้กำหนดผลเอง
function result_markIncomplete_(body, user) {
  return content_edit_(body, user, c => {
    if (result_locked_(c)) return RESULT_LOCKED;
    const cfg = grade_config_(c);
    if (!result_any_(cfg.criteria)) return { ok: false, error: 'ยังไม่ได้ตั้งเกณฑ์จบวิชา' };
    const g = grade_rows_(c, true);
    let n = 0;
    g.rows.forEach(r => {
      if (r.criteria && !r.criteria.pass && !r.override) {
        const e = db_rows_('Enrollments').find(x => x.enrollId === r.enrollId);
        if (e) { e.override = 'ร'; e.updatedAt = Date.now(); db_update_('Enrollments', e._row, e); n++; }
      }
    });
    return { ok: true, count: n };
  });
}
