// คุณคิด — จุดรับคำขอของ Web App
// Deploy: Execute as "Me", Who has access "Anyone" (ทุกคำสั่งตรวจ session เอง)

function doGet() {
  return respond_({ ok: true, app: APP_NAME });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    return respond_(route_(String(body.action || ''), body));
  } catch (err) {
    console.error(err.stack || err.message);
    return respond_({ ok: false, error: 'ระบบขัดข้อง กรุณาลองใหม่' });
  }
}

function route_(action, body) {
  if (action === 'login') return auth_login_(body);
  if (action === 'invite') return course_invite_(body);

  const user = auth_verify_(body.token);
  if (!user) return { ok: false, error: 'Unauthorized' };

  if (action === 'me') return { ok: true, user: user };
  if (action === 'logout') return auth_logout_(body.token);

  if (['listTeachers', 'inviteTeacher', 'setTeacherActive'].indexOf(action) >= 0) {
    if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
    if (action === 'listTeachers') return admin_listTeachers_();
    if (action === 'inviteTeacher') return admin_inviteTeacher_(body, user);
    return admin_setTeacherActive_(body, user);
  }
  if (action === 'myCourses') return course_mine_(user);
  if (action === 'join') return course_join_(body, user);

  const teach = {
    teacherCourses: () => course_teacherList_(user),
    createCourse: () => course_create_(body, user),
    courseRoom: () => course_room_(body, user),
    setRoom: () => course_setRoom_(body, user),
    decide: () => course_decide_(body, user)
  };
  if (Object.prototype.hasOwnProperty.call(teach, action)) {
    return user.isTeacher ? teach[action]() : { ok: false, error: 'เฉพาะครู' };
  }
  return { ok: false, error: 'Unknown action' };
}

function respond_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// รันครั้งเดียวจากหน้าแก้ไข Apps Script: สร้างชีตฐานข้อมูล หัวตาราง และตั้งตัวคุณเป็นผู้ดูแล (รันซ้ำได้)
function setupKhunKhit() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SPREADSHEET_ID')) {
    props.setProperty('SPREADSHEET_ID', SpreadsheetApp.create('KhunKhit-DB').getId());
  }
  Object.keys(SCHEMA).forEach(db_sheet_);
  const email = String(Session.getEffectiveUser().getEmail()).toLowerCase();
  if (!db_rows_('Members').some(m => String(m.email).toLowerCase() === email)) {
    const now = Date.now();
    db_insert_('Members', {
      memberId: admin_id_('mem'), email: email, name: '', role: 'admin',
      active: true, invitedBy: 'setup', createdAt: now, updatedAt: now
    });
  }
  console.log('พร้อมใช้งาน ผู้ดูแล: ' + email);
  console.log('ชีตฐานข้อมูล: ' + db_().getUrl());
}
