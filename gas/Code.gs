// คุณคิด — จุดรับคำขอของ Web App
// Deploy: Execute as "Me", Who has access "Anyone" (ทุกคำสั่งตรวจ session เอง)

function doGet() {
  return respond_({ ok: true, app: APP_NAME });
}

function doPost(e) {
  try {
    db_reset_();
    const body = JSON.parse(e.postData.contents || '{}');
    return respond_(route_(String(body.action || ''), body));
  } catch (err) {
    console.error(err.stack || err.message);
    if (err.busy) return respond_({ ok: false, busy: true, error: err.message });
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

  if (['listTeachers', 'inviteTeacher', 'setTeacherActive', 'studentData', 'deleteStudent', 'mailStatus', 'saveReportSettings', 'setTemplate'].indexOf(action) >= 0) {
    if (!user.isAdmin) return { ok: false, error: 'เฉพาะผู้ดูแลระบบ' };
    if (action === 'listTeachers') return admin_listTeachers_();
    if (action === 'inviteTeacher') return admin_inviteTeacher_(body, user);
    if (action === 'mailStatus') return mail_status_(body, user);
    if (action === 'saveReportSettings') return report_settingsSave_(body, user);
    if (action === 'setTemplate') return copy_setTemplate_(body, user);
    if (action === 'studentData') return delete_studentInfo_(body, user);
    if (action === 'deleteStudent') return delete_student_(body, user);
    return admin_setTeacherActive_(body, user);
  }
  if (action === 'myCourses') return course_mine_(user);
  if (action === 'join') return course_join_(body, user);
  if (action === 'myNews') return news_mine_(user);
  if (action === 'myHome') return home_student_(user, body.all === true);
  if (action === 'myResults') return home_results_(user);
  if (action === 'editEnrollment') return course_editEnroll_(body, user);
  if (action === 'requestExtension') return extend_request_(body, user);
  if (action === 'myMessages') return msg_mine_(body, user);
  if (action === 'askTeacher') return msg_ask_(body, user);

  if (action === 'myPath') return content_myPath_(body, user);
  if (action === 'mark') return content_mark_(body, user);
  if (action === 'myWorks') return work_mine_(body, user);
  if (action === 'submit') return work_submit_(body, user);
  if (action === 'photo') return work_photo_(body, user);
  if (action === 'file') return work_file_(body, user);
  if (action === 'quizStart') return quiz_start_(body, user);
  if (action === 'quizSave') return quiz_act_('save', body, user);
  if (action === 'quizLeave') return quiz_act_('leave', body, user);
  if (action === 'quizSubmit') return quiz_act_('submit', body, user);
  if (action === 'quizResult') return quiz_view_(body, user);

  const teach = {
    progress: () => progress_get_(body, user),
    report: () => report_get_(body, user),
    reportCourse: () => report_course_(body, user),
    reportSettings: () => report_settingsGet_(body, user),
    saveSigners: () => report_saveSigners_(body, user),
    setPlan: () => plan_set_(body, user),
    works: () => work_teacherList_(body, user),
    saveWork: () => work_save_(body, user),
    deleteWork: () => work_delete_(body, user),
    workDetail: () => work_detail_(body, user),
    grade: () => work_grade_(body, user),
    quizControl: () => quiz_control_(body, user),
    gradeBook: () => grade_book_(body, user),
    saveGradeConfig: () => grade_saveConfig_(body, user),
    setOverride: () => grade_override_(body, user),
    announceResult: () => result_announce_(body, user),
    copySources: () => copy_sources_(user),
    deleteCourse: () => delete_course_(body, user),
    evidenceFile: () => evidence_file_(body, user),
    workMessages: () => msg_thread_teacher_(body, user),
    replyStudent: () => msg_reply_(body, user),
    copyCourse: () => copy_course_(body, user),
    shareStructure: () => copy_share_(body, user),
    markIncomplete: () => result_markIncomplete_(body, user),
    content: () => content_get_(body, user),
    setSequential: () => content_setSequential_(body, user),
    saveUnit: () => content_saveUnit_(body, user),
    saveItem: () => content_saveItem_(body, user),
    deleteContent: () => content_delete_(body, user),
    moveContent: () => content_move_(body, user),
    teacherCourses: () => course_teacherList_(user),
    newsList: () => news_list_(body, user),
    newsSave: () => news_save_(body, user),
    newsDecide: () => news_decide_(body, user),
    newsDelete: () => news_delete_(body, user),
    teacherHome: () => home_teacher_(user),
    decideExtension: () => extend_decide_(body, user),
    setPause: () => plan_pause_(body, user),
    terms: () => term_list_(user),
    saveTerm: () => term_save_(body, user),
    addYear: () => term_addYear_(body, user),
    hideTerm: () => term_hide_(body, user),
    closeCourse: () => course_close_(body, user),
    regradeQuiz: () => quiz_regrade_(body, user),
    createCourse: () => course_create_(body, user),
    courseInfo: () => info_get_(body, user),
    saveCourseInfo: () => info_save_(body, user),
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
  db_reset_();
  CacheService.getScriptCache().remove('members');
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SPREADSHEET_ID')) {
    props.setProperty('SPREADSHEET_ID', SpreadsheetApp.create('KhunKhit-DB').getId());
  }
  // เขียนหัวตารางซ้ำ เพื่อเติมคอลัมน์ใหม่ (คอลัมน์ใหม่ต่อท้ายเสมอ)
  Object.keys(SCHEMA).forEach(name => db_sheet_(name).getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]));
  work_folder_(); // สร้างโฟลเดอร์ภาพใบงาน และขอสิทธิ์ Drive ไว้ตั้งแต่ตอนติดตั้ง
  const email = String(Session.getEffectiveUser().getEmail()).toLowerCase();
  if (!db_rows_('Members').some(m => String(m.email).toLowerCase() === email)) {
    const now = Date.now();
    db_insert_('Members', {
      memberId: admin_id_('mem'), email: email, name: '', role: 'admin',
      active: true, invitedBy: 'setup', createdAt: now, updatedAt: now
    });
  }
  backup_install_(); // สำรองชีตทุกวันและล้างรายการเข้าสู่ระบบที่หมดอายุ
  mail_install_(); // ส่งอีเมลแจ้งผลที่เข้าคิวไว้ (ครั้งแรกจะขอสิทธิ์ส่งอีเมล)
  console.log('พร้อมใช้งาน ผู้ดูแล: ' + email);
  console.log('ชีตฐานข้อมูล: ' + db_().getUrl());
}
