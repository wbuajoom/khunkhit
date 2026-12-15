// สำรองชีตอัตโนมัติ และล้างรายการเข้าสู่ระบบที่หมดอายุ (ทำวันละครั้ง)
// เก็บสำเนารายวัน 14 ชุด และรายเดือน 6 ชุด ในโฟลเดอร์ส่วนตัว KhunKhit-สำรอง
const BACKUP_DAYS = 14;
const BACKUP_MONTHS = 6;
const BACKUP_DAY_NAME = 'KhunKhit-DB สำรอง ';
const BACKUP_MONTH_NAME = 'KhunKhit-DB รายเดือน ';

function backup_folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('BACKUP_FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  const folder = DriveApp.createFolder('KhunKhit-สำรอง');
  props.setProperty('BACKUP_FOLDER_ID', folder.getId());
  return folder;
}

function backup_files_(folder) {
  const out = [], it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (!f.isTrashed()) out.push(f);
  }
  return out;
}

function backup_run_() {
  const source = DriveApp.getFileById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  const folder = backup_folder_(), today = plan_today_();
  const have = backup_files_(folder).map(f => f.getName());
  [BACKUP_DAY_NAME + today, BACKUP_MONTH_NAME + today.slice(0, 7)].forEach(name => {
    if (have.indexOf(name) < 0) source.makeCopy(name, folder);
  });
  // ลบชุดเก่า: ชื่อลงท้ายด้วยวันที่ เรียงตามชื่อได้เลย ; ไฟล์ชื่ออื่นไม่แตะ
  [[BACKUP_DAY_NAME, BACKUP_DAYS], [BACKUP_MONTH_NAME, BACKUP_MONTHS]].forEach(rule => {
    backup_files_(folder).filter(f => f.getName().indexOf(rule[0]) === 0)
      .sort((a, b) => a.getName() < b.getName() ? 1 : -1)
      .slice(rule[1]).forEach(f => f.setTrashed(true));
  });
}

// ลบ session ที่ออกจากระบบ หมดอายุ หรือไม่ได้ใช้นานเกินกำหนด
function sessions_clean_() {
  return db_lock_(() => {
    const now = Date.now(), rows = db_rows_('Sessions');
    const keep = rows.filter(r => !r.revokedAt && Number(r.expiresAt) > now && Number(r.lastUsedAt) + SESSION_IDLE_DAYS * DAY_MS > now);
    const gone = rows.length - keep.length;
    if (!gone) return 0;
    const sh = db_sheet_('Sessions'), head = SCHEMA.Sessions;
    if (keep.length) sh.getRange(2, 1, keep.length, head.length).setValues(keep.map(r => head.map(h => db_cell_(r[h]))));
    sh.insertRowAfter(sh.getMaxRows()); // ชีตต้องเหลือแถวว่างอย่างน้อยหนึ่งแถวจึงลบได้
    sh.deleteRows(keep.length + 2, gone);
    delete DB_ROWS_.Sessions;
    return gone;
  });
}

// ตัวตั้งเวลาเรียกฟังก์ชันนี้ ; กดรันเองจากหน้าแก้ไขก็ได้
function dailyKhunKhit() {
  db_reset_();
  backup_run_();
  sessions_clean_();
  mail_clean_();
}

function backup_install_() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'dailyKhunKhit')) {
    ScriptApp.newTrigger('dailyKhunKhit').timeBased().everyDays(1).atHour(2).inTimezone('Asia/Bangkok').create();
  }
  dailyKhunKhit(); // สำรองชุดแรกทันที จะได้ตรวจได้ว่าใช้ได้
}
