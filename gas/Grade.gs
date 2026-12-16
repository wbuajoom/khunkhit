// สมุดคะแนนและเกรด (วิธีคิดเดียวกับคุณคาบ: หมวดคะแนนถ่วงน้ำหนัก ปัดครึ่งขึ้น)

const GRADE_DEFAULT_SCHEME = [
  { minScore: 80, gp: 4 }, { minScore: 75, gp: 3.5 }, { minScore: 70, gp: 3 }, { minScore: 65, gp: 2.5 },
  { minScore: 60, gp: 2 }, { minScore: 55, gp: 1.5 }, { minScore: 50, gp: 1 }, { minScore: 0, gp: 0 }
];
const GRADE_OVERRIDES = ['', 'ร', 'มส', 'ผ', 'มผ'];

function grade_config_(course) {
  let c = {};
  try { c = JSON.parse(course.gradeConfig || '{}'); } catch (e) { c = {}; }
  return {
    categories: c.categories || [], scheme: c.scheme || GRADE_DEFAULT_SCHEME,
    type: c.type === 'passfail' ? 'passfail' : 'grade', passMin: c.passMin === undefined ? 50 : c.passMin,
    showGrade: c.showGrade === true, criteria: result_clean_(c.criteria), announcedAt: Number(c.announcedAt) || 0
  };
}

function grade_pack_(cfg) {
  return JSON.stringify({ categories: cfg.categories, scheme: cfg.scheme, type: cfg.type, passMin: cfg.passMin, showGrade: cfg.showGrade,
    criteria: cfg.criteria, announcedAt: cfg.announcedAt });
}

// final = ตัดเกรด: นับทุกงานที่เผยแพร่ งานที่ไม่มีคะแนนเป็น 0 ; ระหว่างเทอม = นับเฉพาะงานที่เริ่มให้คะแนนแล้ว
function grade_rows_(course, final) {
  const cfg = grade_config_(course);
  const roster = work_roster_(course.courseId);
  const emails = roster.map(e => String(e.email));
  const subs = db_rows_('Submissions').filter(s => s.courseId === course.courseId && work_hasScore_(s) && emails.indexOf(String(s.email)) >= 0);
  const scores = {};
  subs.forEach(s => { scores[s.workId + '|' + s.email] = Number(s.score); });
  const draft = content_draftWorks_(course.courseId);
  const all = work_list_(course.courseId).filter(w => content_true_(w.published) && !draft[w.workId] && work_graded_(w));
  const counted = all.filter(w => final || subs.some(s => s.workId === w.workId));
  const cats = cfg.categories;
  const uncategorized = cats.length ? all.filter(w => !cats.some(c => c.id === w.categoryId)).map(w => String(w.title)) : [];

  const rows = roster.map(e => {
    const email = String(e.email);
    const sc = w => scores[w.workId + '|' + email] || 0;
    const missing = counted.filter(w => scores[w.workId + '|' + email] === undefined).length;
    const catPct = [];
    let exact = null;
    if (cats.length) {
      let acc = 0, used = 0, allWeight = 0;
      cats.forEach(c => {
        allWeight += c.weight;
        const list = counted.filter(w => w.categoryId === c.id);
        if (!list.length) return catPct.push(null);
        const pct = list.reduce((n, w) => n + sc(w), 0) * 100 / list.reduce((n, w) => n + Number(w.maxScore), 0);
        catPct.push(Math.floor(pct + 0.5 + 1e-9));
        acc += pct * c.weight; used += c.weight;
      });
      const den = final ? allWeight : used;
      if (used > 0 && den > 0) exact = acc / den;
    } else if (counted.length) {
      exact = counted.reduce((n, w) => n + sc(w), 0) * 100 / counted.reduce((n, w) => n + Number(w.maxScore), 0);
    }
    const total = exact === null ? null : Math.floor(exact + 0.5 + 1e-9);
    const override = String(e.override || '');
    let result = '–';
    if (override) result = override;
    else if (total !== null) {
      if (cfg.type === 'passfail') result = total >= cfg.passMin ? 'ผ' : 'มผ';
      else {
        const hit = cfg.scheme.slice().sort((a, b) => b.minScore - a.minScore).find(s => total >= s.minScore);
        result = String(hit ? hit.gp : 0);
      }
    }
    return {
      enrollId: e.enrollId, email: email, name: String(e.name), studentId: String(e.studentId), classRoom: String(e.classRoom),
      number: String(e.number), cats: catPct, total: total, missing: missing, override: override, result: result
    };
  });
  const totals = {};
  rows.forEach(r => { totals[r.email] = r.total; });
  const ev = result_eval_(course, cfg, totals);
  rows.forEach(r => { if (ev[r.email]) r.criteria = ev[r.email]; });
  return { rows: rows, uncategorized: uncategorized };
}

function grade_book_(body, user) {
  const c = course_own_(body.courseId, user);
  if (!c) return { ok: false, error: 'ไม่พบวิชานี้' };
  const out = grade_rows_(c, body.final === true);
  return { ok: true, course: course_view_(c), config: grade_config_(c), rows: out.rows, required: result_requiredWorks_(c.courseId).length, uncategorized: out.uncategorized };
}

function grade_saveConfig_(body, user) {
  const cfg = body.config || {};
  const cats = [];
  for (const x of (Array.isArray(cfg.categories) ? cfg.categories.slice(0, 10) : [])) {
    const name = course_text_(x.name, 60), weight = Number(x.weight);
    if (!name || !(weight > 0 && weight <= 100)) return { ok: false, error: 'หมวดคะแนนต้องมีชื่อ และน้ำหนัก 1 ถึง 100' };
    cats.push({ id: /^cat_[a-f0-9]{16}$/.test(x.id) ? x.id : admin_id_('cat'), name: name, weight: weight });
  }
  if (cats.length && Math.abs(cats.reduce((n, c) => n + c.weight, 0) - 100) > 0.001) return { ok: false, error: 'น้ำหนักทุกหมวดต้องรวมได้ 100' };
  // เกณฑ์ขั้นต่ำของเกรด 4 ถึง 1 ต้องลดหลั่นกัน ; เกรด 0 เริ่มที่ 0 เสมอ
  const mins = (Array.isArray(cfg.mins) ? cfg.mins : []).map(Number);
  if (mins.length !== 7 || mins.some((m, i) => !(m > 0 && m <= 100) || (i && m >= mins[i - 1]))) {
    return { ok: false, error: 'เกณฑ์เกรด 4 ถึง 1 ต้องอยู่ระหว่าง 1 ถึง 100 และลดลงตามลำดับ' };
  }
  const passMin = Number(cfg.passMin);
  if (!(passMin >= 0 && passMin <= 100)) return { ok: false, error: 'เกณฑ์ผ่านต้องอยู่ระหว่าง 0 ถึง 100' };
  const scheme = GRADE_DEFAULT_SCHEME.map((s, i) => ({ gp: s.gp, minScore: i < 7 ? mins[i] : 0 }));
  const criteria = result_clean_(cfg.criteria);
  if (!result_valid_(criteria)) return { ok: false, error: 'เกณฑ์จบวิชาต้องอยู่ระหว่าง 1 ถึง 100' };
  return content_edit_(body, user, c => {
    if (result_locked_(c)) return RESULT_LOCKED;
    c.gradeConfig = grade_pack_({ categories: cats, scheme: scheme, type: cfg.type === 'passfail' ? 'passfail' : 'grade', passMin: passMin,
      showGrade: cfg.showGrade === true, criteria: criteria, announcedAt: 0 });
    c.updatedAt = Date.now();
    db_update_('Courses', c._row, c);
    return { ok: true };
  });
}

function grade_override_(body, user) {
  if (GRADE_OVERRIDES.indexOf(body.override) < 0) return { ok: false, error: 'ค่าไม่ถูกต้อง' };
  return content_edit_(body, user, c => {
    if (result_locked_(c)) return RESULT_LOCKED;
    const e = db_rows_('Enrollments').find(r => r.enrollId === body.enrollId && r.courseId === c.courseId);
    if (!e) return { ok: false, error: 'ไม่พบนักเรียน' };
    e.override = body.override; e.updatedAt = Date.now();
    db_update_('Enrollments', e._row, e);
    return { ok: true };
  });
}
