// ชั้นอ่าน/เขียนชีต — อ้างคอลัมน์ด้วยชื่อหัวตาราง อ่านและเขียนเป็นชุด

// จำไว้เฉพาะภายในคำขอเดียว เพื่อไม่อ่านชีตเดิมซ้ำ ; db_lock_ จะล้างก่อนอ่านใหม่เสมอ
let DB_SS_ = null;
let DB_ROWS_ = {};

function db_reset_() { DB_SS_ = null; DB_ROWS_ = {}; }

function db_() {
  if (DB_SS_) return DB_SS_;
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('ยังไม่ได้ตั้งค่าระบบ: รันฟังก์ชัน setupKhunKhit ก่อน');
  DB_SS_ = SpreadsheetApp.openById(id);
  return DB_SS_;
}

function db_sheet_(name) {
  const ss = db_();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]);
    sh.setFrozenRows(1);
  }
  return sh;
}

// คืนแถวข้อมูลเป็น object พร้อมเลขแถว (_row ใช้ภายในเท่านั้น ไม่ใช่ ID)
function db_rows_(name) {
  if (!DB_ROWS_[name]) DB_ROWS_[name] = db_read_(name);
  // คืนสำเนา เพราะผู้เรียกแก้ค่าในแถวก่อนบันทึก
  return DB_ROWS_[name].map(r => Object.assign({}, r));
}

function db_read_(name) {
  const sh = db_sheet_(name);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const head = SCHEMA[name];
  return sh.getRange(2, 1, last - 1, head.length).getValues().map((r, i) => {
    const o = { _row: i + 2 };
    head.forEach((h, c) => { o[h] = r[c]; });
    return o;
  });
}

function db_insert_(name, obj) {
  delete DB_ROWS_[name];
  const sh = db_sheet_(name);
  sh.appendRow(SCHEMA[name].map(h => db_cell_(obj[h])));
}

// เก็บเฉพาะแถวที่ keep(row) เป็นจริง เขียนทับทั้งชีตในครั้งเดียว (เร็วกว่าลบทีละแถว) คืนจำนวนแถวที่ถูกลบ
function db_keep_(name, keep) {
  const rows = db_rows_(name), kept = rows.filter(keep), gone = rows.length - kept.length;
  if (!gone) return 0;
  const sh = db_sheet_(name), head = SCHEMA[name];
  if (kept.length) sh.getRange(2, 1, kept.length, head.length).setValues(kept.map(r => head.map(h => db_cell_(r[h]))));
  sh.insertRowAfter(sh.getMaxRows()); // ชีตต้องเหลือแถวว่างอย่างน้อยหนึ่งแถวจึงลบได้
  sh.deleteRows(kept.length + 2, gone);
  delete DB_ROWS_[name];
  return gone;
}

// เพิ่มหลายแถวในครั้งเดียว (เร็วกว่า appendRow ทีละแถวมาก)
function db_insertMany_(name, objs) {
  delete DB_ROWS_[name];
  if (!objs.length) return;
  const sh = db_sheet_(name), head = SCHEMA[name];
  sh.getRange(sh.getLastRow() + 1, 1, objs.length, head.length).setValues(objs.map(o => head.map(h => db_cell_(o[h]))));
}

function db_update_(name, row, obj) {
  delete DB_ROWS_[name];
  const sh = db_sheet_(name);
  sh.getRange(row, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name].map(h => db_cell_(obj[h]))]);
}

function db_remove_(name, match) {
  const sh = db_sheet_(name);
  db_rows_(name).filter(match).map(r => r._row).sort((a, b) => b - a).forEach(n => sh.deleteRow(n));
  delete DB_ROWS_[name];
}

// กันข้อความถูกตีความเป็นสูตร และกันชีตแปลงเป็นตัวเลข/วันที่ (เช่น 01234 หรือ 2/2569)
function db_cell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') return v;
  return /^[=+\-@\d]/.test(v) ? "'" + v : v;
}

// เข้าคิวบันทึก: รอได้นานขึ้น ถ้ายังไม่ได้คิวจะแจ้ง busy (ยังไม่มีอะไรถูกเขียน หน้าเว็บลองใหม่ได้)
function db_lock_(fn) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(30000); } catch (e) {
    const busy = new Error('ระบบมีคนใช้พร้อมกันมาก ลองใหม่อีกครั้ง');
    busy.busy = true;
    throw busy;
  }
  DB_ROWS_ = {}; // คนอื่นอาจเขียนไปแล้วระหว่างรอคิว
  try {
    const out = fn();
    SpreadsheetApp.flush(); // เขียนให้เสร็จก่อนปล่อยคิว
    return out;
  } finally { lock.releaseLock(); }
}
