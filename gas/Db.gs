// ชั้นอ่าน/เขียนชีต — อ้างคอลัมน์ด้วยชื่อหัวตาราง อ่านและเขียนเป็นชุด

function db_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('ยังไม่ได้ตั้งค่าระบบ: รันฟังก์ชัน setupKhunKhit ก่อน');
  return SpreadsheetApp.openById(id);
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
  const sh = db_sheet_(name);
  sh.appendRow(SCHEMA[name].map(h => db_cell_(obj[h])));
}

function db_update_(name, row, obj) {
  const sh = db_sheet_(name);
  sh.getRange(row, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name].map(h => db_cell_(obj[h]))]);
}

function db_remove_(name, match) {
  const sh = db_sheet_(name);
  db_rows_(name).filter(match).map(r => r._row).sort((a, b) => b - a).forEach(n => sh.deleteRow(n));
}

// กันข้อความถูกตีความเป็นสูตร และกันชีตแปลงเป็นตัวเลข/วันที่ (เช่น 01234 หรือ 2/2569)
function db_cell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') return v;
  return /^[=+\-@\d]/.test(v) ? "'" + v : v;
}

function db_lock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}
