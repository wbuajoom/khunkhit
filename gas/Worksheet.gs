// ใบงานหลายรูปแบบ: อัตนัย ตาราง รูปผลงาน ลิงก์คลิป และไฟล์ (ไม่มีปรนัย ครูตรวจเอง)
const SHEET_TYPES = ['essay', 'table', 'photo', 'link', 'file'];
const FILE_MAX_BYTES = 5000000;
const FILE_KINDS = {
  pdf: { head: 'JVBER', mime: 'application/pdf' },
  docx: { head: 'UEsD', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
};

function blocks_id_(id, used) {
  let v = /^b[\w-]{1,40}$/.test(String(id || '')) && !used[id] ? String(id) : '';
  while (!v || used[v]) v = admin_id_('b').replace(/[^\w-]/g, '');
  used[v] = true;
  return v;
}
function work_blocks_(w) { return quiz_json_(w.blocks, []); }
function work_answers_(s) { return quiz_json_(s && s.answers, {}); }

// ตรวจหัวข้อในใบงานจากฟอร์มครู คืน {error} หรือ {blocks}
function sheet_blocks_(list) {
  if (!Array.isArray(list)) return { blocks: [] };
  if (list.length > 20) return { error: 'ใบงานหนึ่งมีได้ไม่เกิน 20 หัวข้อ' };
  const used = {}, out = [], count = {};
  for (let n = 0; n < list.length; n++) {
    const q = list[n] || {}, at = 'หัวข้อ ' + (n + 1) + ': ';
    const type = SHEET_TYPES.indexOf(q.type) >= 0 ? q.type : '';
    const text = String(q.text || '').replace(/\r/g, '').trim().slice(0, 2000);
    if (!type) return { error: at + 'ชนิดไม่ถูกต้อง' };
    if (!text) return { error: at + 'ใส่คำสั่งหรือคำถาม' };
    count[type] = (count[type] || 0) + 1;
    if (type === 'photo' && count.photo > 1) return { error: 'ใส่หัวข้อรูปผลงานได้หัวข้อเดียว (แนบได้ 5 ภาพ)' };
    if (type === 'file' && count.file > 3) return { error: 'ใส่หัวข้อไฟล์ได้ไม่เกิน 3 หัวข้อ' };
    const b = { id: blocks_id_(q.id, used), type: type, text: text };
    if (type === 'table') {
      const labels = v => (Array.isArray(v) ? v : []).map(x => String(x || '').trim().slice(0, 100)).filter(Boolean);
      b.cols = labels(q.cols); b.rows = labels(q.rows);
      if (!b.cols.length || b.cols.length > 6) return { error: at + 'ใส่หัวคอลัมน์ 1 ถึง 6 ช่อง' };
      if (!b.rows.length || b.rows.length > 20) return { error: at + 'ใส่ชื่อแถว 1 ถึง 20 แถว' };
    }
    out.push(b);
  }
  if (JSON.stringify(out).length > 45000) return { error: 'ใบงานยาวเกินไป' };
  return { blocks: out };
}

// ตรวจคำตอบที่นักเรียนส่ง คืน {error} หรือ {answers, uploads: [{blockId, name, mime, bytes}]}
function sheet_read_(blocks, body, old) {
  const a = body.answers && typeof body.answers === 'object' ? body.answers : {};
  const files = body.files && typeof body.files === 'object' ? body.files : {};
  const before = work_answers_(old), answers = {}, uploads = [];
  for (let n = 0; n < blocks.length; n++) {
    const b = blocks[n], v = a[b.id], at = 'หัวข้อ ' + (n + 1) + ': ';
    if (b.type === 'essay') {
      const text = String(v || '').replace(/\r/g, '').trim().slice(0, 5000);
      if (!text) return { error: at + 'ยังไม่ได้ตอบ' };
      answers[b.id] = text;
    } else if (b.type === 'table') {
      const cells = b.rows.map((r, i) => b.cols.map((c, j) => String((v && v[i] && v[i][j]) || '').trim().slice(0, 300)));
      if (!cells.some(r => r.some(Boolean))) return { error: at + 'ยังไม่ได้กรอกตาราง' };
      answers[b.id] = cells;
    } else if (b.type === 'link') {
      const url = content_url_(v);
      if (!url) return { error: at + 'วางลิงก์ที่ขึ้นต้นด้วย https://' };
      answers[b.id] = url;
    } else if (b.type === 'file') {
      const f = files[b.id];
      if (!f) {
        if (!before[b.id]) return { error: at + 'ยังไม่ได้แนบไฟล์' };
        answers[b.id] = before[b.id];
        continue;
      }
      const name = String(f.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(-80);
      const ext = (name.match(/\.(pdf|docx)$/i) || [])[1];
      const kind = ext && FILE_KINDS[ext.toLowerCase()];
      const data = typeof f.data === 'string' ? f.data : '';
      if (!kind || data.indexOf(kind.head) !== 0) return { error: at + 'รับเฉพาะไฟล์ PDF หรือ Word (.docx)' };
      if (data.length > FILE_MAX_BYTES * 4 / 3 + 8) return { error: at + 'ไฟล์ใหญ่เกิน 5 MB' };
      let bytes;
      try { bytes = Utilities.base64Decode(data); } catch (e) { return { error: at + 'ไฟล์เสียหาย ลองแนบใหม่' }; }
      uploads.push({ blockId: b.id, name: name, mime: kind.mime, bytes: bytes });
    }
  }
  if (JSON.stringify(answers).length > 45000) return { error: 'คำตอบยาวเกินไป ย่อให้สั้นลง' };
  return { answers: answers, uploads: uploads };
}

// ไฟล์ทั้งหมดใน Drive ของงานที่ส่งหนึ่งชิ้น (ภาพและไฟล์แนบ)
function work_files_(s) {
  const a = work_answers_(s);
  return work_photos_(s).concat(Object.keys(a).map(k => a[k] && a[k].fileId).filter(Boolean));
}

// ดาวน์โหลดไฟล์แนบ: เจ้าของงาน หรือครูเจ้าของวิชา
function work_file_(body, user) {
  const s = db_rows_('Submissions').find(r => r.subId === body.subId);
  const allowed = s && (String(s.email) === user.email ? !!content_enrolled_(s.courseId, user) : user.isTeacher && !!course_own_(s.courseId, user));
  const f = allowed && work_answers_(s)[String(body.blockId)];
  if (!f || !f.fileId) return { ok: false, error: 'ไม่พบไฟล์' };
  return { ok: true, name: f.name, type: f.mime, data: Utilities.base64Encode(DriveApp.getFileById(f.fileId).getBlob().getBytes()) };
}
