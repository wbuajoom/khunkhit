// จำลองบริการของ Apps Script ในหน่วยความจำ แล้วเรียก doPost จริง
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path'), assert = require('assert');
const sheets = {}, props = {}, cache = {}, tokens = {};
let owner = 'owner@gmail.com';
// ชีตจริงตัดเครื่องหมาย ' นำหน้าออกตอนอ่าน
const unq = v => typeof v === 'string' && v[0] === "'" ? v.slice(1) : v;
const sheet = () => {
  const d = [];
  return {
    getLastRow: () => d.length,
    setFrozenRows() {},
    appendRow: r => d.push(r.slice()),
    deleteRow: i => d.splice(i - 1, 1),
    deleteRows: (i, k) => d.splice(i - 1, k),
    getMaxRows: () => d.length,
    insertRowAfter() {},
    getRange: (row, col, n = 1, m = 1) => ({
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => unq((d[row - 1 + i] || [])[col - 1 + j] ?? ''))),
      setValues: v => v.forEach((r, i) => { d[row - 1 + i] = d[row - 1 + i] || []; r.forEach((x, j) => { d[row - 1 + i][col - 1 + j] = x; }); })
    }),
    data: d
  };
};
const ss = { getSheetByName: n => sheets[n], insertSheet: n => (sheets[n] = sheet()), getId: () => 'SS1', getUrl: () => 'url' };
const files = {};
// โฟลเดอร์สำรอง: เก็บแค่ชื่อและสถานะถังขยะ
const copies = [], triggers = [], mails = [];
const copyFile = f => ({ getName: () => f.name, isTrashed: () => f.trashed, setTrashed: v => { f.trashed = v; } });
const backupFolder = { getId: () => 'BACKUP', getFiles: () => { const list = copies.slice(); let i = 0; return { hasNext: () => i < list.length, next: () => copyFile(list[i++]) }; } };
const ctx = {
  quota: 100,
  DriveApp: {
    createFolder: name => name === 'KhunKhit-สำรอง' ? backupFolder : ({ getId: () => 'FOLDER' }),
    getFolderById: id => id === 'BACKUP' ? backupFolder : ({ createFile: b => { const id = 'f' + Object.keys(files).length; files[id] = { bytes: b.bytes, trashed: false }; return { getId: () => id }; } }),
    getFileById: id => id === 'SS1' ? { makeCopy: name => copies.push({ name, trashed: false }) } : ({ setTrashed: v => { files[id].trashed = v; }, getBlob: () => ({ getBytes: () => files[id].bytes }) })
  },
  console: { log() {}, error() {} },
  ScriptApp: {
    getProjectTriggers: () => triggers.map(h => ({ getHandlerFunction: () => h })),
    newTrigger: h => { const b = { timeBased: () => b, everyDays: () => b, everyMinutes: () => b, atHour: () => b, inTimezone: () => b, create: () => triggers.push(h) }; return b; }
  },
  MailApp: { getRemainingDailyQuota: () => ctx.quota, sendEmail: m => { if (ctx.mailFail) throw new Error('mail down'); mails.push(m); } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], setProperty: (k, v) => { props[k] = v; } }) },
  SpreadsheetApp: { openById: () => ss, create: () => ss, flush() {} },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ waitLock() { if (ctx.lockFail) throw new Error('timeout'); }, releaseLock() {} }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => owner }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) },
  Utilities: {
    base64Decode: s => [...Buffer.from(s, 'base64')], base64Encode: b => Buffer.from(b).toString('base64'),
    newBlob: (bytes, type, name) => ({ bytes, type, name }),
    getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, Charset: {},
    computeDigest: (a, s) => [...crypto.createHash('sha256').update(s).digest()].map(b => (b > 127 ? b - 256 : b))
  },
  UrlFetchApp: { fetch: u => ({ getContentText: () => JSON.stringify(tokens[decodeURIComponent(u.split('id_token=')[1])] || { error: 'bad' }) }) }
};
vm.createContext(ctx);
const dir = path.join(__dirname, '..', 'gas');
vm.runInContext(['Config', 'Db', 'Auth', 'Admin', 'Extend', 'Home', 'Term', 'Backup', 'Course', 'Content', 'Work', 'Grade', 'Result', 'Copy', 'Delete', 'Evidence', 'Messages', 'Report', 'Mail', 'Info', 'Progress', 'Plan', 'Quiz', 'Worksheet', 'News', 'Code'].map(f => fs.readFileSync(path.join(dir, f + '.gs'), 'utf8')).join('\n'), ctx);

const post = (action, body = {}) => ctx.doPost({ postData: { contents: JSON.stringify({ action, ...body }) } });
const google = (email, extra = {}) => {
  const id = 'g-' + email + Object.keys(tokens).length;
  tokens[id] = { email, name: email.split('@')[0], aud: vm.runInContext('GOOGLE_CLIENT_ID', ctx), email_verified: 'true', exp: Date.now() / 1000 + 3600, hd: email.split('@')[1], ...extra };
  return id;
};
const login = (email, extra) => post('login', { idToken: google(email, extra) });
let n = 0;
const check = (cond, label) => { assert.ok(cond, label); n++; };

ctx.setupKhunKhit();
ctx.setupKhunKhit();
check(sheets.Members.data.length === 2, 'setup ซ้ำไม่เพิ่มผู้ดูแลซ้ำ');

const admin = login('owner@gmail.com', { hd: undefined });
check(admin.ok && admin.user.isAdmin, 'เจ้าของเป็นผู้ดูแลแม้ไม่ใช่อีเมลโรงเรียน');
const stu = login('kid@bp-school.ac.th');
check(stu.ok && !stu.user.isTeacher, 'นักเรียนเข้าได้ ไม่เป็นครู');
check(!login('x@gmail.com').ok, 'อีเมลอื่นเข้าไม่ได้');
check(!login('x@bp-school.ac.th', { hd: undefined }).ok, 'ไม่มี hd เข้าไม่ได้');
check(!login('a@bp-school.ac.th', { aud: 'other' }).ok, 'aud ผิด');
check(!login('b@bp-school.ac.th', { exp: 1 }).ok, 'โทเค็นหมดอายุ');
check(!sheets.Sessions.data.some(r => r.includes(admin.token)), 'ไม่เก็บโทเค็นจริง');

check(post('me', { token: 'kt_nope' }).error === 'Unauthorized', 'โทเค็นปลอม');
check(!post('listTeachers', { token: stu.token }).ok, 'นักเรียนดูรายชื่อครูไม่ได้');
check(!post('inviteTeacher', { token: stu.token, email: 'kid@bp-school.ac.th' }).ok, 'นักเรียนเชิญตัวเองไม่ได้');
check(!post('inviteTeacher', { token: admin.token, email: 't@gmail.com' }).ok, 'เชิญได้เฉพาะอีเมลโรงเรียน');
check(post('inviteTeacher', { token: admin.token, email: 'T@bp-school.ac.th', name: '=HYPERLINK(1)' }).ok, 'เชิญครู');
check(sheets.Members.data[2][2] === "'=HYPERLINK(1)", 'กันสูตรในชื่อ');
const t = login('t@bp-school.ac.th');
check(t.user.isTeacher && !t.user.isAdmin, 'ครูได้สิทธิ์ครู');
check(!post('listTeachers', { token: t.token }).ok, 'ครูจัดการครูไม่ได้');

const list = post('listTeachers', { token: admin.token }).teachers;
check(list.length === 2, 'รายชื่อครู');
check(post('setTeacherActive', { token: admin.token, memberId: list[1].memberId, active: false }).ok, 'ปิดสิทธิ์');
check(post('me', { token: t.token }).user.isTeacher === false, 'ปิดสิทธิ์มีผลทันที');
check(!post('setTeacherActive', { token: admin.token, memberId: list[0].memberId, active: false }).ok, 'ปิดสิทธิ์ตัวเองไม่ได้');

check(post('logout', { token: stu.token }).ok, 'ออกจากระบบ');
check(post('me', { token: stu.token }).error === 'Unauthorized', 'โทเค็นที่ออกแล้วใช้ไม่ได้');
check(post('nothing', { token: admin.token }).error === 'Unknown action', 'action ไม่รู้จัก');
// ---------- วิชาและการลงทะเบียน ----------
post('inviteTeacher', { token: admin.token, email: 't@bp-school.ac.th', name: 'ครูหนึ่ง' });
post('inviteTeacher', { token: admin.token, email: 't2@bp-school.ac.th', name: 'ครูสอง' });
const t1 = login('t@bp-school.ac.th'), t2 = login('t2@bp-school.ac.th');
const s1 = login('s1@bp-school.ac.th'), s2 = login('s2@bp-school.ac.th');
check(!post('createCourse', { token: s1.token, title: 'x' }).ok, 'นักเรียนสร้างวิชาไม่ได้');
check(!post('createCourse', { token: t1.token, title: ' ' }).ok, 'ต้องมีชื่อวิชา');
const made = post('createCourse', { token: t1.token, title: 'การงานอาชีพ ม.2', term: '2/2569', color: 'red' });
check(made.ok, 'สร้างวิชา');
const room = () => post('courseRoom', { token: t1.token, courseId: made.courseId });
const code = room().course.joinCode;
check(/^[A-HJKMNP-Z2-9]{8}$/.test(code), 'รหัสห้อง 8 ตัว');
check(room().course.term === '2/2569' && room().course.color === '#0F766E', 'ภาคเรียนเป็นข้อความ สีนอกชุดใช้ค่าเริ่มต้น');
check(!post('courseRoom', { token: t2.token, courseId: made.courseId }).ok, 'ครูคนอื่นดูห้องไม่ได้');
check(!post('courseRoom', { token: admin.token, courseId: made.courseId }).ok, 'ผู้ดูแลไม่ใช่เจ้าของวิชา');
check(post('teacherCourses', { token: t2.token }).courses.length === 0, 'ครูเห็นเฉพาะวิชาตัวเอง');
const inv = post('invite', { code: code.toLowerCase() });
check(inv.ok && inv.course.teacherName === 'ครูหนึ่ง' && !inv.course.joinCode, 'ลิงก์เชิญเปิดก่อนล็อกอินได้');
const form = { code: code, studentId: '01234', name: 'เด็กหนึ่ง', classRoom: 'ม.2/1', number: '12' };
check(!post('join', { ...form }).ok, 'ไม่ล็อกอินลงทะเบียนไม่ได้');
check(!post('join', { ...form, token: s1.token, studentId: '123' }).ok, 'เลขประจำตัว 5 หลัก');
check(!post('join', { ...form, token: admin.token }).ok, 'อีเมลนอกโรงเรียนลงทะเบียนไม่ได้');
check(post('join', { ...form, token: s1.token }).status === 'pending', 'ค่าเริ่มต้นรอครูอนุมัติ');
check(post('join', { ...form, token: s1.token }).status === 'pending' && room().students.length === 1, 'ส่งซ้ำไม่สร้างแถวเพิ่ม');
check(room().students[0].studentId === '01234', 'ศูนย์นำหน้าไม่หาย');
const e1 = room().students[0].enrollId;
check(!post('decide', { token: t2.token, enrollId: e1, decision: 'approved' }).ok, 'ครูคนอื่นอนุมัติไม่ได้');
check(!post('decide', { token: s1.token, enrollId: e1, decision: 'approved' }).ok, 'นักเรียนอนุมัติตัวเองไม่ได้');
check(!post('decide', { token: t1.token, enrollId: e1, decision: 'removed' }).ok, 'นำออกได้เฉพาะคนในห้อง');
check(post('decide', { token: t1.token, enrollId: e1, decision: 'approved' }).ok, 'อนุมัติ');
check(post('myCourses', { token: s1.token }).enrollments[0].status === 'approved', 'นักเรียนเห็นสถานะ');
check(post('myCourses', { token: s2.token }).enrollments.length === 0, 'ไม่เห็นของคนอื่น');
check(post('teacherCourses', { token: t1.token }).courses[0].students === 1, 'นับนักเรียน');
check(post('setRoom', { token: t1.token, courseId: made.courseId, approval: 'auto' }).ok, 'ตั้งอนุมัติอัตโนมัติ');
check(post('join', { ...form, token: s2.token }).status === 'pending', 'เลขประจำตัวซ้ำ ต้องให้ครูตรวจ');
check(room().students.every(s => s.duplicate), 'ครูเห็นว่าเลขซ้ำ');
check(post('join', { ...form, token: login('s3@bp-school.ac.th').token, studentId: '11111' }).status === 'approved', 'อนุมัติอัตโนมัติ');
post('decide', { token: t1.token, enrollId: e1, decision: 'removed' });
check(post('myCourses', { token: s1.token }).enrollments.length === 0, 'ถูกนำออกแล้วไม่เห็นวิชา');
check(post('join', { ...form, token: s1.token, studentId: '22222' }).status === 'pending', 'คนที่ถูกนำออกกลับเข้าเองไม่ได้');
post('setRoom', { token: t1.token, courseId: made.courseId, open: false });
check(!post('join', { ...form, token: login('s4@bp-school.ac.th').token }).ok, 'ปิดรับแล้วลงทะเบียนไม่ได้');
check(!post('invite', { code: code }).ok, 'ปิดรับแล้วลิงก์เชิญใช้ไม่ได้');
// ---------- เนื้อหาและความคืบหน้า ----------
const m2 = post('createCourse', { token: t1.token, title: 'งานช่าง' }), cid = m2.courseId;
const code2 = post('courseRoom', { token: t1.token, courseId: cid }).course.joinCode;
post('join', { ...form, code: code2, token: s2.token, studentId: '33333' });
const req = post('courseRoom', { token: t1.token, courseId: cid }).students[0];
const T = (a, b = {}) => post(a, { token: t1.token, courseId: cid, ...b });
const S = (a, b = {}) => post(a, { token: s2.token, courseId: cid, ...b });
check(!S('myPath').ok, 'ยังไม่อนุมัติ เปิดเนื้อหาไม่ได้');
T('decide', { enrollId: req.enrollId, decision: 'approved' });
check(!S('saveUnit', { title: 'x' }).ok, 'นักเรียนแก้เนื้อหาไม่ได้');
check(!post('content', { token: t2.token, courseId: cid }).ok && !post('saveUnit', { token: t2.token, courseId: cid, title: 'x' }).ok, 'ครูอื่นแก้ไม่ได้');
const u1 = T('saveUnit', { title: 'หน่วย 1', published: true }).unitId;
const u2 = T('saveUnit', { title: 'หน่วย 2', published: true }).unitId;
const u3 = T('saveUnit', { title: 'ร่าง' }).unitId;
check(!T('saveItem', { unitId: u1, kind: 'video', title: 'v', url: 'javascript:alert(1)' }).ok, 'ลิงก์อันตรายถูกปฏิเสธ');
check(!T('saveItem', { unitId: u1, kind: 'video', title: 'v' }).ok, 'วิดีโอต้องมีลิงก์');
check(!T('saveItem', { unitId: u1, kind: 'live', title: 'l', liveAt: '2026-02-30 10:00' }).ok, 'วันที่ไม่มีจริง');
check(T('saveItem', { unitId: u1, kind: 'video', title: 'v', url: 'https://youtu.be/abcdefghijk', required: true }).ok, 'เพิ่มวิดีโอ');
check(T('saveItem', { unitId: u1, kind: 'live', title: 'l', liveAt: '2026-12-20 19:00' }).ok, 'เพิ่มเรียนสด');
check(T('saveItem', { unitId: u2, kind: 'note', title: 'n', note: 'ลับหน่วยสอง', required: true }).ok, 'เพิ่มข้อความ');
T('saveItem', { unitId: u3, kind: 'note', title: 'd', note: 'ฉบับร่างลับ' });
check(T('content').units[0].items[1].liveAt === '2026-12-20 19:00', 'เวลาเรียนสดเป็นข้อความ');
check(T('setSequential', { sequential: true }).ok, 'ตั้งเรียนตามลำดับ');
let p = S('myPath');
check(p.units.length === 2 && !JSON.stringify(p).includes('ฉบับร่างลับ'), 'ไม่เห็นฉบับร่าง');
check(p.units[1].locked && p.units[1].items.length === 0 && !JSON.stringify(p).includes('ลับหน่วยสอง'), 'หน่วยล็อกไม่ส่งเนื้อหา');
const i1 = p.units[0].items[0].itemId, i2 = T('content').units[1].items[0].itemId;
check(!S('mark', { itemId: i2 }).ok, 'เปิดของหน่วยล็อกไม่ได้');
check(S('mark', { itemId: i1 }).ok && S('myPath').units[0].items[0].done, 'เปิดแล้วนับว่าเรียน');
p = S('myPath');
check(!p.units[1].locked && p.percent === 50 && p.units[0].complete, 'ปลดล็อกและคิดร้อยละ');
check(S('mark', { itemId: i1, done: false }).ok && S('myPath').units[0].items[0].done, 'ยกเลิกเองไม่ได้');
T('moveContent', { target: 'unit', id: u2, dir: -1 });
check(T('content').units[0].unitId === u2, 'ย้ายหน่วย');
T('moveContent', { target: 'item', id: T('content').units[1].items[1].itemId, dir: -1 });
check(T('content').units[1].items[0].kind === 'live', 'ย้ายรายการ');
check(!post('deleteContent', { token: t2.token, courseId: cid, target: 'unit', id: u1 }).ok, 'ครูอื่นลบไม่ได้');
check(T('deleteContent', { target: 'unit', id: u1 }).ok && T('content').units.length === 2, 'ลบหน่วยพร้อมรายการ');
check(sheets.Items.data.length === 3, 'รายการของหน่วยที่ลบหายด้วย');
// ---------- ใบงาน การส่งภาพ และเกรด ----------
const g = post('createCourse', { token: t1.token, title: 'เกษตร' }).courseId;
const gcode = post('courseRoom', { token: t1.token, courseId: g }).course.joinCode;
const kids = ['k1', 'k2'].map((k, i) => { const u = login(k + '@bp-school.ac.th'); post('join', { ...form, code: gcode, token: u.token, studentId: '4000' + i, number: String(i + 1) }); return u; });
post('courseRoom', { token: t1.token, courseId: g }).students.forEach(s => post('decide', { token: t1.token, enrollId: s.enrollId, decision: 'approved' }));
const G = (a, b = {}) => post(a, { token: t1.token, courseId: g, ...b });
const K = (i, a, b = {}) => post(a, { token: kids[i].token, courseId: g, ...b });
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
check(!K(0, 'saveWork', { title: 'x', maxScore: 10 }).ok, 'นักเรียนสร้างงานไม่ได้');
check(!G('saveWork', { title: 'x', maxScore: 0 }).ok, 'คะแนนเต็มต้องมากกว่า 0');
const mins = [80, 75, 70, 65, 60, 55, 50];
check(!G('saveGradeConfig', { config: { categories: [{ name: 'a', weight: 60 }], mins: mins, passMin: 50 } }).ok, 'น้ำหนักต้องรวม 100');
check(!G('saveGradeConfig', { config: { categories: [], mins: [80, 85, 70, 65, 60, 55, 50], passMin: 50 } }).ok, 'เกณฑ์ต้องลดหลั่น');
check(G('saveGradeConfig', { config: { categories: [{ name: 'เก็บ', weight: 70 }, { name: 'สอบ', weight: 30 }], mins: mins, passMin: 50 } }).ok, 'ตั้งหมวดคะแนน');
const [c1, c2] = G('gradeBook').config.categories.map(c => c.id);
const w1 = G('saveWork', { title: 'ใบงาน', maxScore: 20, categoryId: c1, published: true, dueAt: '2020-01-01 10:00' }).workId;
const w2 = G('saveWork', { title: 'สอบ', maxScore: 50, categoryId: c2, mode: 'manual', published: true }).workId;
const w3 = G('saveWork', { title: 'ร่าง', maxScore: 10 }).workId;
check(K(0, 'myWorks').works.length === 2, 'ไม่เห็นงานฉบับร่าง');
check(!K(0, 'submit', { workId: w1, photos: [] }).ok, 'ต้องแนบภาพ');
check(!K(0, 'submit', { workId: w1, photos: [Buffer.from('<svg>').toString('base64')] }).ok, 'รับเฉพาะ JPEG');
check(!K(0, 'submit', { workId: w1, photos: Array(6).fill(jpg) }).ok, 'ไม่เกิน 5 ภาพ');
check(!K(0, 'submit', { workId: w2, photos: [jpg] }).ok && !K(0, 'submit', { workId: w3, photos: [jpg] }).ok, 'งานกรอกคะแนน/ร่าง ส่งไม่ได้');
check(K(0, 'submit', { workId: w1, photos: [jpg, jpg], note: '=1+1' }).ok, 'ส่งงาน');
const sub1 = K(0, 'myWorks').works[0].sub;
check(sub1.status === 'submitted' && sub1.isLate && sub1.photoCount === 2, 'สถานะส่งแล้ว ส่งช้า');
check(K(0, 'photo', { subId: sub1.subId, index: 0 }).data === jpg && G('photo', { subId: sub1.subId, index: 1 }).ok, 'เจ้าของและครูดูภาพได้');
check(!K(1, 'photo', { subId: sub1.subId, index: 0 }).ok && !post('photo', { token: t2.token, subId: sub1.subId, index: 0 }).ok, 'คนอื่นดูภาพไม่ได้');
check(!post('workDetail', { token: t2.token, courseId: g, workId: w1 }).ok && !post('grade', { token: t2.token, courseId: g, workId: w1, rows: [{}] }).ok, 'ครูอื่นตรวจไม่ได้');
const ids = G('workDetail', { workId: w1 }).students.map(s => s.enrollId);
check(!G('grade', { workId: w1, rows: [{ enrollId: ids[0], score: 21 }] }).ok, 'คะแนนเกินเต็มไม่ได้');
check(!G('grade', { workId: w1, rows: [{ enrollId: ids[0], decision: 'returned', feedback: ' ' }] }).ok, 'ส่งคืนต้องมีข้อความ');
check(G('grade', { workId: w1, rows: [{ enrollId: ids[0], decision: 'returned', feedback: 'ถ่ายใหม่' }] }).ok, 'ส่งคืน');
check(K(0, 'submit', { workId: w1, photos: [jpg] }).ok && files.f0.trashed && !files.f2.trashed, 'ส่งใหม่ ภาพเก่าลงถังขยะ');
check(G('grade', { workId: w1, rows: [{ enrollId: ids[0], score: 16, feedback: 'ดี' }, { enrollId: ids[1], score: 10 }] }).ok, 'ให้คะแนน');
check(!K(0, 'submit', { workId: w1, photos: [jpg] }).ok, 'ตรวจแล้วส่งซ้ำไม่ได้');
check(!G('saveWork', { workId: w1, title: 'ใบงาน', maxScore: 12, categoryId: c1, published: true }).ok, 'ลดคะแนนเต็มต่ำกว่าที่ให้แล้วไม่ได้');
// ระหว่างเทอม: มีเฉพาะหมวดเก็บ 16/20 = 80 -> เกรด 4 ; คนที่สอง 10/20 = 50 -> 1
let book = G('gradeBook').rows;
check(book[0].total === 80 && book[0].result === '4' && book[1].total === 50 && book[1].result === '1', 'คะแนนระหว่างเทอม');
// ตัดเกรด: 80*0.7 = 56 -> 1.5 ; 50*0.7 = 35 -> 0
book = G('gradeBook', { final: true }).rows;
check(book[0].total === 56 && book[0].result === '1.5' && book[1].total === 35 && book[1].result === '0', 'ตัดเกรดนับงานที่ขาดเป็นศูนย์');
G('grade', { workId: w2, rows: [{ enrollId: ids[0], score: 40 }] });
// 80*0.7 + 80*0.3 = 80
check(G('gradeBook', { final: true }).rows[0].result === '4', 'รวมสองหมวด');
check(K(0, 'myWorks').grade === undefined && K(0, 'myWorks').earned === 56, 'ไม่เห็นเกรดจนกว่าครูเปิด');
G('saveGradeConfig', { config: { categories: G('gradeBook').config.categories, mins: mins, passMin: 50, showGrade: true } });
check(K(0, 'myWorks').grade.result === '4', 'เปิดให้เห็นเกรด');
check(!G('setOverride', { enrollId: ids[0], override: 'A' }).ok && G('setOverride', { enrollId: ids[0], override: 'ร' }).ok && G('gradeBook').rows[0].result === 'ร', 'ผล ร');
G('grade', { workId: w2, rows: [{ enrollId: ids[0], score: '' }] });
check(G('workDetail', { workId: w2 }).students[0].sub.score === '', 'ล้างคะแนน');
check(!post('deleteWork', { token: t2.token, courseId: g, workId: w1 }).ok, 'ครูอื่นลบงานไม่ได้');
check(G('deleteWork', { workId: w1 }).ok && files.f2.trashed && K(0, 'myWorks').works.length === 1, 'ลบงานพร้อมภาพ');
// ---------- ใบงานในหน่วยการเรียน ----------
const uA = G('saveUnit', { title: 'ก', published: true }).unitId;
const uB = G('saveUnit', { title: 'ข', published: true }).unitId;
const uD = G('saveUnit', { title: 'ร่าง' }).unitId;
G('setSequential', { sequential: true });
const nw = { title: 'ปลูกผัก', maxScore: 10, mode: 'submit' };
check(!G('saveItem', { unitId: uA, kind: 'work', work: { title: '' }, required: true }).ok, 'งานใหม่ต้องมีชื่อ');
check(G('saveItem', { unitId: uA, kind: 'work', work: nw, required: true }).ok, 'สร้างใบงานจากหน้าเนื้อหา');
const itA = G('content').units.find(u => u.unitId === uA).items[0];
check(itA.kind === 'work' && itA.title === 'ปลูกผัก' && itA.maxScore === 10, 'รายการใบงานใช้ข้อมูลจากตัวงาน');
check(!G('saveItem', { unitId: uB, kind: 'work', refId: itA.refId }).ok, 'งานเดียวอยู่ได้หน่วยเดียว');
G('saveItem', { unitId: uB, kind: 'work', work: { title: 'หน่วยสอง', maxScore: 5 }, required: true });
G('saveItem', { unitId: uD, kind: 'work', work: { title: 'งานในร่าง', maxScore: 5 }, required: true });
const refB = G('content').units.find(u => u.unitId === uB).items[0].refId;
const refD = G('content').units.find(u => u.unitId === uD).items[0].refId;
let titles = K(1, 'myWorks').works.map(w => w.title);
check(titles.includes('ปลูกผัก') && !titles.includes('หน่วยสอง') && !titles.includes('งานในร่าง'), 'งานในหน่วยล็อกและร่างถูกซ่อน');
check(!K(1, 'submit', { workId: refB, photos: [jpg] }).ok && !K(1, 'submit', { workId: refD, photos: [jpg] }).ok, 'ส่งงานที่ยังไม่เปิดไม่ได้');
check(!K(1, 'mark', { itemId: itA.itemId, done: true }).ok, 'ติ๊กใบงานเองไม่ได้');
check(!G('gradeBook', { final: true }).uncategorized.includes('งานในร่าง'), 'งานในหน่วยร่างไม่นับคะแนน');
K(1, 'submit', { workId: itA.refId, photos: [jpg] });
let path5 = K(1, 'myPath');
check(path5.units[0].items[0].done && !path5.units[1].locked && path5.units[0].items[0].sub.status === 'submitted', 'ส่งงานแล้วปลดล็อกหน่วยถัดไป');
G('grade', { workId: itA.refId, rows: [{ enrollId: G('workDetail', { workId: itA.refId }).students[1].enrollId, decision: 'returned', feedback: 'แก้' }] });
check(K(1, 'myPath').units[1].locked, 'ส่งคืนแล้วยังไม่นับว่าเสร็จ');
G('deleteContent', { target: 'item', id: itA.itemId });
check(K(1, 'myWorks').works.some(w => w.workId === itA.refId), 'เอาออกจากหน่วยแล้วงานยังอยู่');
check(G('saveItem', { unitId: uA, kind: 'work', refId: itA.refId }).ok, 'เลือกงานเดิมใส่หน่วย');
G('deleteWork', { workId: itA.refId });
check(G('content').units.find(u => u.unitId === uA).items.length === 0, 'ลบงานแล้วรายการในหน่วยหายด้วย');
// ---------- ใช้พร้อมกันหลายคน ----------
ctx.lockFail = true;
const sessions = sheets.Sessions.data.length;
check(login('rush@bp-school.ac.th').ok && sheets.Sessions.data.length === sessions + 1, 'ล็อกอินได้แม้คิวเขียนเต็ม');
const before = Object.values(files).filter(f => !f.trashed).length;
const w9 = (ctx.lockFail = false, G('saveWork', { title: 'คิว', maxScore: 5, published: true }).workId);
ctx.lockFail = true;
const busy = K(1, 'submit', { workId: w9, photos: [jpg] });
check(busy.busy === true && !busy.ok, 'คิวเต็มตอบ busy');
check(Object.values(files).filter(f => !f.trashed).length === before, 'คิวเต็มแล้วไม่มีภาพค้าง');
ctx.lockFail = false;
check(K(1, 'submit', { workId: w9, photos: [jpg] }).ok, 'ลองใหม่สำเร็จ');
check(K(1, 'myPath').mine.works.some(w => w.workId === w9), 'หน้าวิชาได้รายการงานมาด้วย');
// ---------- ความคืบหน้าของครู ----------
const pc = post('createCourse', { token: t1.token, title: 'คืบหน้า' }).courseId;
const P = (a, b = {}) => post(a, { token: t1.token, courseId: pc, ...b });
const pcode = P('courseRoom').course.joinCode;
const pk = [0, 1].map(i => { const u = login('p' + i + '@bp-school.ac.th'); post('join', { ...form, code: pcode, token: u.token, studentId: '5000' + i, number: String(i + 1) }); return u; });
P('courseRoom').students.forEach(s => P('decide', { enrollId: s.enrollId, decision: 'approved' }));
const pu = P('saveUnit', { title: 'ห1', published: true }).unitId;
P('saveUnit', { title: 'ว่าง', published: true });
P('saveItem', { unitId: pu, kind: 'note', title: 'n', note: 'n', required: true });
P('saveItem', { unitId: pu, kind: 'work', work: { title: 'เลยกำหนดแล้ว', maxScore: 5, dueAt: '2020-01-01 10:00' }, required: true });
let pr = P('progress');
check(pr.ok && pr.units.length === 2 && pr.students.length === 2 && pr.works === 1, 'โครงความคืบหน้า');
check(pr.students[0].cells[0].state === 'overdue' && pr.students[0].overdue[0] === 'เลยกำหนดแล้ว' && pr.students[0].cells[1].state === 'empty', 'งานเลยกำหนด');
const PK = (i, a, b = {}) => post(a, { token: pk[i].token, courseId: pc, ...b });
const [note, wk] = PK(0, 'myPath').units[0].items;
PK(0, 'mark', { itemId: note.itemId });
PK(0, 'submit', { workId: wk.refId, photos: [jpg] });
pr = P('progress');
check(pr.students[0].cells[0].state === 'done' && pr.students[0].percent === 100 && pr.students[0].sent === 1 && !pr.students[0].overdue.length, 'ทำครบแล้ว');
check(pr.students[1].percent === 0 && pr.students[1].daysAway === 0, 'คนที่ยังไม่ทำ และเข้าระบบวันนี้');
check(!post('progress', { token: t2.token, courseId: pc }).ok && !PK(0, 'progress').ok, 'คนอื่นดูความคืบหน้าไม่ได้');
// ---------- แผนการเรียนรายคน ----------
const lc = post('createCourse', { token: t1.token, title: 'ทางไกล' }).courseId;
const L = (a, b = {}) => post(a, { token: t1.token, courseId: lc, ...b });
const lcode = L('courseRoom').course.joinCode;
const lk = login('far@bp-school.ac.th');
post('join', { ...form, code: lcode, token: lk.token, studentId: '60001', number: '1' });
const eid = L('courseRoom').students[0].enrollId;
const LK = (a, b = {}) => post(a, { token: lk.token, courseId: lc, ...b });
check(!L('setPlan', { enrollId: eid, startDate: '2020-01-06' }).ok, 'ยังไม่อนุมัติ ตั้งแผนไม่ได้');
L('decide', { enrollId: eid, decision: 'approved' });
check(!L('saveUnit', { title: 'ผิด', weeks: 99 }).ok && !L('saveUnit', { title: 'ผิด', weeks: 1.5 }).ok && !L('saveUnit', { title: 'ผิด', hours: -1 }).ok, 'สัปดาห์/ชั่วโมงผิด');
const l1 = L('saveUnit', { title: 'ล1', published: true, weeks: 2, hours: 4 }).unitId;
const l2 = L('saveUnit', { title: 'ล2', published: true, weeks: '3', hours: 1.5 }).unitId;
L('saveItem', { unitId: l1, kind: 'work', work: { title: 'งานหนึ่ง', maxScore: 5, dueAt: '2020-01-01 10:00' }, required: true });
L('saveItem', { unitId: l2, kind: 'work', work: { title: 'งานสอง', maxScore: 5 }, required: true });
L('saveUnit', { unitId: l1, title: 'ล1 ใหม่', published: true });
check(L('content').units[0].weeks === 2 && L('content').units[0].hours === 4, 'แก้ชื่อหน่วยแล้วสัปดาห์ไม่หาย');
let lp = LK('myPath');
check(lp.plan === null && lp.units[0].due === '' && lp.units[0].items[0].dueAt === '2020-01-01 10:00', 'ไม่มีแผน ใช้กำหนดส่งเดิม');
check(!L('setPlan', { enrollId: eid, startDate: '2020-02-30' }).ok && !L('setPlan', { enrollId: eid, startDate: '2020-03-02', endDate: '2020-03-01' }).ok, 'วันผิด');
check(!LK('setPlan', { enrollId: eid, startDate: '2020-01-06' }).ok && !post('setPlan', { token: t2.token, courseId: lc, enrollId: eid, startDate: '2020-01-06' }).ok, 'คนอื่นตั้งแผนไม่ได้');
const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const day = n => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
check(L('setPlan', { enrollId: eid, startDate: day(-15) }).ok, 'ตั้งแผน');
check(L('courseRoom').students[0].startDate === day(-15), 'หน้าห้องเห็นวันเริ่ม');
lp = LK('myPath');
check(lp.plan.week === 3 && lp.plan.weeks === 5 && lp.plan.endDate === day(19) && lp.plan.hours === 5.5, 'สัปดาห์ของแผน');
check(lp.units[0].due === day(-2) && lp.units[0].late && lp.units[1].start === day(-1) && lp.units[1].due === day(19) && !lp.units[1].late, 'ช่วงของหน่วย');
check(lp.units[0].items[0].dueAt === day(-2) + ' 23:59' && lp.units[1].items[0].dueAt === day(19) + ' 23:59', 'กำหนดส่งรายคน');
check(LK('myWorks').works[1].dueAt === day(19) + ' 23:59', 'รายการงานใช้กำหนดรายคน');
let lpr = L('progress');
check(lpr.students[0].plan.behind[0] === 'ล1 ใหม่' && lpr.students[0].plan.expected === 50 && lpr.students[0].overdue[0] === 'งานหนึ่ง', 'ช้ากว่าแผน');
LK('submit', { workId: lp.units[1].items[0].refId, photos: [jpg] });
check(LK('myWorks').works[1].sub.isLate === false, 'ส่งทันตามแผนตัวเอง');
LK('submit', { workId: lp.units[0].items[0].refId, photos: [jpg] });
check(LK('myWorks').works[0].sub.isLate === true, 'ส่งช้าตามแผน');
lpr = L('progress');
check(!lpr.students[0].plan.behind.length && lpr.waiting === 2 && lpr.pending === 0, 'ส่งครบแล้วไม่ช้า และมีงานรอตรวจ');
check(lpr.queue.length === 2 && lpr.queue[0].enrollId === eid && lpr.queue[0].title === 'งานสอง' && lpr.students[0].enrollId === eid, 'คิวรอตรวจเรียงตามเวลาส่ง');
check(lpr.students[0].plan.units.length === lpr.units.length && lpr.students[0].plan.units[1].fromWeek === 3 && lpr.students[0].plan.startDate === day(-15), 'กำหนดรายหน่วยของนักเรียน');
L('setPlan', { enrollId: eid, startDate: day(0), endDate: day(10) });
lp = LK('myPath');
check(lp.units[1].due === day(10) && lp.plan.weeks === 2 && lp.plan.week === 1, 'วันสิ้นสุดตัดกำหนดส่ง');
check(L('setPlan', { enrollId: eid, startDate: '' }).ok && LK('myPath').plan === null, 'ลบแผน');
console.log('ผ่าน ' + n + ' ข้อ');

// ---------- แบบทดสอบ และใบงานหลายรูปแบบ ----------
{
const qc = post('createCourse', { token: t1.token, title: 'ทดสอบ' }).courseId;
const Q = (a, b = {}) => post(a, { token: t1.token, courseId: qc, ...b });
const qcode = Q('courseRoom').course.joinCode;
const qk = [0, 1].map(i => { const u = login('q' + i + '@bp-school.ac.th'); post('join', { ...form, code: qcode, token: u.token, studentId: '7000' + i, number: String(i + 1) }); return u; });
Q('courseRoom').students.forEach(s => Q('decide', { enrollId: s.enrollId, decision: 'approved' }));
const S = (i, a, b = {}) => post(a, { token: qk[i].token, courseId: qc, ...b });
const blocks = [
  { type: 'mcq', text: 'มีดควรเก็บที่ไหน', points: 2, options: ['ลิ้นชักมีด', 'บนพื้น', 'ในอ่าง'], correct: 0 },
  { type: 'tf', text: 'ล้างมือก่อนทำอาหาร', points: 1, correct: true },
  { type: 'fill', text: 'ดับไฟน้ำมันด้วย', points: 1, answers: ['ฝาหม้อ', 'Lid'] },
  { type: 'match', text: 'จับคู่', points: 2, pairs: [{ left: 'ทัพพี', right: 'ตัก' }, { left: 'ตะหลิว', right: 'ผัด' }] }
];
check(!Q('saveWork', { mode: 'quiz', title: 'ว่าง', blocks: [] }).ok, 'ต้องมีคำถาม');
check(!Q('saveWork', { mode: 'quiz', title: 'ผิด', blocks: [{ ...blocks[0], correct: 5 }] }).ok, 'ต้องมีตัวเลือกที่ถูก');
const made = Q('saveWork', { mode: 'quiz', title: 'สอบย่อย', blocks, published: true, settings: { minutes: 10 } });
check(made.ok, 'สร้างแบบทดสอบ: ' + made.error);
const wid = made.workId;
let det = Q('workDetail', { workId: wid });
check(det.work.maxScore === 6 && det.work.quiz.leave === 'limit' && det.work.quiz.maxLeaves === 2 && !det.started, 'คะแนนเต็มคิดจากข้อ ค่าเริ่มต้นออกได้ 2 ครั้ง');
const leak = JSON.stringify([S(0, 'myPath'), S(0, 'myWorks', { workId: wid })]);
check(!leak.includes('มีดควรเก็บ') && !leak.includes('Lid'), 'ยังไม่เริ่ม ไม่ส่งคำถามหรือเฉลย');
let st = S(0, 'quizStart', { workId: wid });
check(st.ok && !st.done && st.questions.length === 4 && st.remaining > 590000, 'เริ่มทำ');
check(!JSON.stringify(st).includes('"correct"') && !JSON.stringify(st).includes('Lid') && !JSON.stringify(st).includes('pairs'), 'คำถามไม่มีเฉลย');
const again = S(0, 'quizStart', { workId: wid });
check(JSON.stringify(again.questions) === JSON.stringify(st.questions), 'กลับมาทำต่อ ลำดับเดิม');
check(!S(0, 'submit', { workId: wid, photos: [jpg] }).ok, 'ส่งภาพใส่แบบทดสอบไม่ได้');
check(!Q('saveWork', { workId: wid, mode: 'quiz', title: 'สอบย่อย', blocks: [blocks[0]], published: true }).ok, 'มีคนทำแล้ว แก้คำถามไม่ได้');
check(Q('saveWork', { workId: wid, mode: 'quiz', title: 'สอบย่อย 1', blocks: det.work.blocks, published: true, settings: { minutes: 10 } }).ok, 'แก้ชื่อได้');
const answerFor = (start, right) => {
  const out = {};
  start.questions.forEach(q => {
    if (q.type === 'mcq') out[q.id] = q.options.indexOf(right ? 'ลิ้นชักมีด' : 'บนพื้น');
    if (q.type === 'tf') out[q.id] = right;
    if (q.type === 'fill') out[q.id] = right ? '  lid ' : 'น้ำ';
    if (q.type === 'match') out[q.id] = q.lefts.map(l => q.rights.indexOf(l === 'ทัพพี' ? 'ตัก' : 'ผัด'));
  });
  return out;
};
check(S(0, 'quizSave', { workId: wid, answers: answerFor(st, true) }).ok, 'บันทึกร่าง');
let res = S(0, 'quizSubmit', { workId: wid, answers: answerFor(st, true) });
check(res.done && res.score === 6 && !res.review, 'ได้คะแนนเต็ม ไม่เห็นเฉลย');
res = S(0, 'quizSubmit', { workId: wid, answers: answerFor(st, false) });
check(res.score === 6 && S(0, 'quizStart', { workId: wid }).done, 'ส่งครั้งเดียว');
check(S(0, 'myPath').mine.works[0].sub.score === 6, 'คะแนนเข้าผลการเรียน');
// ออกจากหน้า
st = S(1, 'quizStart', { workId: wid });
let lv = S(1, 'quizLeave', { workId: wid, leaveId: 'a', answers: answerFor(st, false) });
check(!lv.done && lv.leaves === 1, 'ออกครั้งแรก เตือน');
check(S(1, 'quizLeave', { workId: wid, leaveId: 'a' }).leaves === 1, 'ส่งซ้ำไม่นับเพิ่ม');
lv = S(1, 'quizLeave', { workId: wid, leaveId: 'b' });
check(lv.done && lv.reason === 'leave' && lv.score === 2, 'ออกครบ ระบบส่งให้ด้วยคำตอบที่บันทึก');
det = Q('workDetail', { workId: wid, enrollId: Q('workDetail', { workId: wid }).students[1].enrollId });
const two = det.students[1];
check(two.attempt.leaves === 2 && two.attempt.reason === 'leave' && two.review.length === 4 && !det.students[0].review, 'ครูเห็นประวัติและคำตอบรายคน');
check(!Q('grade', { workId: wid, rows: [{ enrollId: two.enrollId, score: '' }] }).ok, 'ลบคะแนนแบบทดสอบไม่ได้');
check(Q('grade', { workId: wid, rows: [{ enrollId: two.enrollId, score: 3 }] }).ok, 'ครูแก้คะแนนได้');
check(!S(1, 'quizControl', { workId: wid, cmd: 'key', show: true }).ok, 'นักเรียนเปิดเฉลยเองไม่ได้');
check(Q('quizControl', { workId: wid, cmd: 'key', show: true }).ok, 'ครูเปิดเฉลย');
res = S(0, 'quizResult', { workId: wid });
check(res.review.length === 4 && res.review.every(r => r.got === r.points), 'เห็นเฉลยรายข้อ');
check(Q('quizControl', { workId: wid, cmd: 'reset', enrollId: two.enrollId }).ok, 'เปิดให้ทำใหม่');
check(S(1, 'myWorks').works[0].sub.status === 'none', 'กลับเป็นยังไม่ทำ');
st = S(1, 'quizStart', { workId: wid });
check(!st.done && st.leaves === 0 && Q('workDetail', { workId: wid }).students[1].attempt.tries === 1, 'เริ่มใหม่ มีประวัติครั้งก่อน');
// หมดเวลา
S(1, 'quizSave', { workId: wid, answers: answerFor(st, true) });
const rowOf = email => sheets.Submissions.data.find(r => r.includes(email) && r.includes(wid));
const di = vm.runInContext("SCHEMA.Submissions.indexOf('detail')", ctx);
const d0 = JSON.parse(rowOf('q1@bp-school.ac.th')[di]); d0.startedAt -= 3600000; rowOf('q1@bp-school.ac.th')[di] = JSON.stringify(d0);
res = S(1, 'quizSubmit', { workId: wid, answers: answerFor(st, false) });
check(res.done && res.reason === 'time' && res.score === 6, 'หมดเวลา ใช้คำตอบที่บันทึกก่อนหมดเวลา');
check(Q('progress').students[0].sent === 1 && Q('gradeBook').rows[1].total === 100, 'ความคืบหน้าและสมุดคะแนนนับแบบทดสอบ');

// ใบงานหลายรูปแบบ
const sb = [
  { type: 'essay', text: 'อธิบายขั้นตอน' },
  { type: 'table', text: 'วัตถุดิบ', cols: ['ปริมาณ', 'ราคา'], rows: ['ข้าว', 'ไข่'] },
  { type: 'link', text: 'คลิปสาธิต' },
  { type: 'file', text: 'รายงาน' }
];
check(!Q('saveWork', { title: 'x', maxScore: 10, blocks: [{ type: 'mcq', text: 'x' }] }).ok, 'ใบงานไม่มีปรนัย');
const sw = Q('saveWork', { title: 'ใบงานรวม', maxScore: 10, blocks: sb, published: true }).workId;
const view = S(0, 'myWorks', { workId: sw }).works.find(w => w.workId === sw);
check(view.blocks.length === 4 && !S(0, 'myWorks').works.find(w => w.workId === sw).blocks, 'ส่งหัวข้อเฉพาะงานที่เปิด');
const [be, bt, bl, bf] = view.blocks.map(b => b.id);
const pdf = Buffer.from('%PDF-1.4 test').toString('base64');
const answers = { [be]: 'หุงข้าว', [bt]: [['1 ถ้วย', ''], ['', '']], [bl]: 'https://youtu.be/abcdefghijk' };
check(!S(0, 'submit', { workId: sw, answers }).ok, 'ต้องแนบไฟล์');
check(!S(0, 'submit', { workId: sw, answers, files: { [bf]: { name: 'a.exe', data: pdf } } }).ok, 'ชนิดไฟล์ผิด');
check(!S(0, 'submit', { workId: sw, answers: { ...answers, [bl]: 'javascript:alert(1)' }, files: { [bf]: { name: 'a.pdf', data: pdf } } }).ok, 'ลิงก์ต้อง https');
const sent = S(0, 'submit', { workId: sw, answers, files: { [bf]: { name: 'รายงาน.pdf', data: pdf } } });
check(sent.ok, 'ส่งใบงาน: ' + sent.error);
let mine = S(0, 'myWorks', { workId: sw }).works.find(w => w.workId === sw);
check(mine.sub.status === 'submitted' && mine.answers[be] === 'หุงข้าว' && mine.answers[bf].name === 'รายงาน.pdf', 'เก็บคำตอบ');
const got = S(0, 'file', { subId: mine.sub.subId, blockId: bf });
check(got.ok && got.data === pdf && !S(1, 'file', { subId: mine.sub.subId, blockId: bf }).ok, 'ดาวน์โหลดไฟล์ได้เฉพาะเจ้าของ');
check(Q('file', { subId: mine.sub.subId, blockId: bf }).ok && !post('file', { token: t2.token, subId: mine.sub.subId, blockId: bf }).ok, 'ครูเจ้าของวิชาเท่านั้น');
const oldFile = mine.answers[bf].fileId;
check(S(0, 'submit', { workId: sw, answers: { ...answers, [be]: 'แก้แล้ว' } }).ok && !files[oldFile].trashed, 'ส่งใหม่โดยใช้ไฟล์เดิม ไฟล์ไม่ถูกลบ');
check(S(0, 'submit', { workId: sw, answers, files: { [bf]: { name: 'b.pdf', data: pdf } } }).ok && files[oldFile].trashed, 'แนบไฟล์ใหม่ ทิ้งไฟล์เดิม');
const row0 = Q('workDetail', { workId: sw }).students[0];
check(row0.sub.hasContent && !row0.answers && Q('workDetail', { workId: sw, enrollId: row0.enrollId }).students[0].answers[be] === 'หุงข้าว', 'ครูเปิดดูคำตอบรายคน');
check(!Q('saveWork', { workId: sw, title: 'ใบงานรวม', maxScore: 10, blocks: [sb[0]], published: true }).ok, 'มีคนส่งแล้ว แก้หัวข้อไม่ได้');
check(Q('saveWork', { workId: sw, title: 'ใบงานรวม 2', maxScore: 10, published: true }).ok && Q('workDetail', { workId: sw }).work.blocks.length === 4, 'แก้ชื่อ หัวข้อยังอยู่');
check(Q('grade', { workId: sw, rows: [{ enrollId: row0.enrollId, score: '', decision: 'returned', feedback: 'แก้' }] }).ok, 'ส่งคืนใบงานที่ไม่มีภาพได้');
check(Q('grade', { workId: sw, rows: [{ enrollId: row0.enrollId, score: 9 }] }).ok && !S(0, 'submit', { workId: sw, answers }).ok, 'ตรวจแล้ว ส่งใหม่ไม่ได้');
const cur = Q('workDetail', { workId: sw, enrollId: row0.enrollId }).students[0].answers[bf].fileId;
Q('deleteWork', { workId: sw });
check(files[cur].trashed, 'ลบงาน ลบไฟล์แนบด้วย');
}
console.log('รวม ' + n + ' ข้อ');

// ---------- ประกาศ และความก้าวหน้าบนการ์ดวิชา ----------
{
const nc = post('createCourse', { token: t1.token, title: 'ประกาศ' }).courseId;
const N = (a, b = {}) => post(a, { token: t1.token, courseId: nc, ...b });
const ncode = N('courseRoom').course.joinCode;
const kid = login('n1@bp-school.ac.th'), other = login('n2@bp-school.ac.th');
post('join', { ...form, code: ncode, token: kid.token, studentId: '80001', number: '1' });
N('decide', { enrollId: N('courseRoom').students[0].enrollId, decision: 'approved' });
const K = (a, b = {}) => post(a, { token: kid.token, courseId: nc, ...b });
check(!K('newsSave', { title: 'x' }).ok && !post('newsSave', { token: t2.token, courseId: nc, title: 'x' }).ok, 'นักเรียนและครูคนอื่นประกาศในวิชาไม่ได้');
check(N('newsSave', { title: 'เตรียมอุปกรณ์', body: 'พรุ่งนี้' }).status === 'published', 'ครูประกาศในวิชาได้ทันที');
check(K('myPath').news[0].title === 'เตรียมอุปกรณ์' && K('myNews').news.some(a => a.title === 'เตรียมอุปกรณ์' && a.courseId === nc) && !post('myNews', { token: other.token }).news.some(a => a.title === 'เตรียมอุปกรณ์'), 'ประกาศวิชาอยู่ทั้งหน้าวิชาและหน้าภาพรวมของคนในวิชา คนนอกไม่เห็น');
const req = post('newsSave', { token: t1.token, title: 'ขอประกาศ', target: nc });
check(req.status === 'pending' && !K('myNews').news.some(a => a.title === 'ขอประกาศ'), 'ครูขอประกาศหน้าแรก ยังไม่แสดง');
const list = post('newsList', { token: admin.token });
const ann = list.news.find(a => a.title === 'ขอประกาศ');
check(list.admin && ann.targetName === 'นักเรียนวิชา ประกาศ' && post('teacherCourses', { token: admin.token }).pendingNews === 1, 'ผู้ดูแลเห็นคำขอ');
check(!post('newsDecide', { token: t1.token, annId: ann.annId, approve: true }).ok, 'ครูอนุมัติเองไม่ได้');
check(!post('newsList', { token: t2.token }).news.some(a => a.title === 'ขอประกาศ'), 'ครูคนอื่นไม่เห็นคำขอ');
check(post('newsDecide', { token: admin.token, annId: ann.annId, approve: true }).ok, 'อนุมัติ');
check(K('myNews').news[0].title === 'ขอประกาศ' && !post('myNews', { token: other.token }).news.length, 'เห็นเฉพาะผู้รับ');
check(post('newsSave', { token: admin.token, title: 'ถึงทุกคน', target: 'all' }).status === 'published' && post('myNews', { token: other.token }).news[0].title === 'ถึงทุกคน', 'ผู้ดูแลประกาศถึงทุกคน');
check(!post('newsSave', { token: t2.token, title: 'x', target: nc }).ok, 'ครูเลือกวิชาคนอื่นเป็นผู้รับไม่ได้');
check(!post('newsDelete', { token: t2.token, annId: ann.annId }).ok && post('newsDelete', { token: t1.token, annId: ann.annId }).ok, 'ลบได้เฉพาะผู้เขียนหรือผู้ดูแล');
const u = N('saveUnit', { title: 'u', published: true }).unitId;
N('saveItem', { unitId: u, kind: 'note', title: 'n', note: 'n', required: true });
let card = post('myCourses', { token: kid.token }).enrollments[0].progress;
check(card.percent === 0 && !card.complete, 'ยังไม่ครบ');
K('mark', { itemId: K('myPath').units[0].items[0].itemId });
card = post('myCourses', { token: kid.token }).enrollments[0].progress;
check(card.percent === 100 && card.complete && K('myPath').complete, 'เรียนครบ');
}
{
const t1 = login('owner@gmail.com', { hd: undefined }), t2 = login('t2@bp-school.ac.th');
const cid = post('createCourse', { token: t1.token, title: 'ข้อมูลวิชา', description: 'คำอธิบายเดิม' }).courseId;
const I = (a, b = {}) => post(a, { token: t1.token, courseId: cid, ...b });
check(I('courseInfo').info.about === 'คำอธิบายเดิม', 'คำอธิบายเดิมขึ้นในข้อมูลรายวิชา');
const full = { title: 'งานอาชีพ', code: 'ง22101', learningArea: 'การงานอาชีพ', credits: '0.5', hours: '20', about: 'บรรทัด 1\nบรรทัด 2', outcomes: 'ก\nข' };
check(I('saveCourseInfo', { info: full }).course.code === 'ง22101', 'บันทึกข้อมูลรายวิชา');
const got = I('courseInfo').info;
check(got.credits === 0.5 && got.hours === 20 && got.about === full.about && got.learningArea === 'การงานอาชีพ', 'อ่านกลับได้ครบ');
check(!I('saveCourseInfo', { info: { ...full, credits: 'abc' } }).ok && !I('saveCourseInfo', { info: { ...full, title: '' } }).ok, 'ตรวจค่าที่ผิด');
I('saveCourseInfo', { info: { ...full, about: '' } });
check(I('courseInfo').info.about === '', 'ล้างคำอธิบายแล้วไม่กลับมา');
check(!post('courseInfo', { token: t2.token, courseId: cid }).ok && !post('saveCourseInfo', { token: t2.token, courseId: cid, info: full }).ok, 'ครูคนอื่นอ่านหรือแก้ไม่ได้');
const kid = login('i1@bp-school.ac.th');
check(!post('saveCourseInfo', { token: kid.token, courseId: cid, info: full }).ok, 'นักเรียนแก้ไม่ได้');
const code = I('courseRoom').course.joinCode;
post('join', { token: kid.token, code, studentId: '81001', name: 'ก ข', classRoom: 'ม.2/1', number: '1' });
I('decide', { enrollId: I('courseRoom').students[0].enrollId, decision: 'approved' });
const K = (a, b = {}) => post(a, { token: kid.token, courseId: cid, ...b });
check(K('myPath').info.credits === 0.5, 'นักเรียนในวิชาอ่านได้');
const unit = I('saveUnit', { title: 'u', published: true }).unitId;
const work = I('saveWork', { title: 'w', detail: 'd', maxScore: 10, mode: 'submit', published: true, blocks: [{ type: 'essay', text: 'ตอบ' }] });
check(work.ok, 'สร้างใบงาน');
I('saveItem', { unitId: unit, kind: 'work', refId: work.workId, required: true });
const w = K('myPath').units[0].items[0];
const answers = {}; answers[K('myWorks', { workId: w.refId }).works[0].blocks[0].id] = 'คำตอบ';
check(K('submit', { workId: w.refId, answers }).ok, 'ส่งงาน');
let p = post('myCourses', { token: kid.token }).enrollments[0].progress;
check(p.complete && p.waiting, 'ส่งแล้วรอตรวจ');
I('grade', { workId: w.refId, rows: [{ enrollId: I('workDetail', { workId: w.refId }).students[0].enrollId, score: 8 }] });
p = post('myCourses', { token: kid.token }).enrollments[0].progress;
check(p.complete && !p.waiting, 'ตรวจแล้วไม่ค้าง');
}
// ---------- ภาคเรียนและช่วงลงทะเบียน ----------
{
const boss = login('owner@gmail.com', { hd: undefined }), t = login('t2@bp-school.ac.th');
const today = ctx.plan_today_(), now = ctx.term_keyOf_(today), term = ctx.term_parse_(now);
const day = k => ctx.plan_addDays_(today, k);
check(ctx.term_parse_('1/2569').start === '2026-04-01' && ctx.term_parse_('1/2569').end === '2026-09-30', 'เทอม 1');
check(ctx.term_parse_('2/2569').start === '2026-10-01' && ctx.term_parse_('2/2569').end === '2027-03-31', 'เทอม 2 จบ 31 มี.ค.');
check(ctx.term_keyOf_('2027-03-31') === '2/2569' && ctx.term_keyOf_('2027-04-01') === '1/2570', 'คิดเทอมจากวันที่');
check(ctx.term_parse_('ฤดูร้อน') === null, 'ชื่อแบบอื่นไม่มีช่วงเวลา');
const terms = post('terms', { token: t.token });
check(terms.ok && terms.current === now && !terms.canEdit && terms.terms.length === 4, 'ครูดูรายการเทอมได้');
const save = (b, who = boss) => post('saveTerm', { token: who.token, termKey: now, ...b });
check(!save({ regStart: day(0), regEnd: day(0) }, t).ok, 'ครูตั้งช่วงรับไม่ได้');
check(!save({ regStart: day(0) }).ok, 'ต้องมีทั้งเปิดและปิด');
check(!save({ regStart: day(1), regEnd: day(0) }).ok, 'ปิดก่อนเปิดไม่ได้');
check(!save({ regStart: day(0), regEnd: ctx.plan_addDays_(term.end, 1) }).ok, 'ปิดรับหลังจบเทอมไม่ได้');
const cid = post('createCourse', { token: t.token, title: 'เทอม', term: now }).courseId;
const T = (a, b = {}) => post(a, { token: t.token, courseId: cid, ...b });
T('setRoom', { approval: 'auto' });
const code = T('courseRoom').course.joinCode;
const join = (id, sid) => { const u = login(id + '@bp-school.ac.th'); return [u, post('join', { token: u.token, code, studentId: sid, name: 'n', classRoom: 'ม.2/1', number: '1' })]; };
// ยังไม่เปิดรับ
if (day(1) <= term.end) {
  check(save({ regStart: day(1), regEnd: day(1) }).ok, 'ตั้งช่วงรับ');
  const early = join('w1', '90001')[1];
  check(!early.ok && early.error.includes('เปิดรับ'), 'ก่อนเปิดรับสมัครไม่ได้');
}
save({ regStart: day(0), regEnd: day(0) });
const [kid, inTime] = join('w2', '90002');
check(inTime.status === 'approved' && !inTime.late, 'ในช่วงรับ อนุมัติอัตโนมัติ');
save({ regStart: day(-2), regEnd: day(-1) });
const [late, after] = join('w3', '90003');
check(after.status === 'pending' && after.late, 'หลังปิดรับ รอครูอนุมัติ');
check(T('courseRoom').students.find(s => s.studentId === '90003').late, 'ครูเห็นว่าสมัครหลังปิดรับ');
save({ regStart: '', regEnd: '' });
check(join('w4', '90004')[1].status === 'approved', 'ยกเลิกช่วงรับแล้วรับตลอด');
const old = post('createCourse', { token: t.token, title: 'เก่า', term: '1/2500' }).courseId;
const oldCode = post('courseRoom', { token: t.token, courseId: old }).course.joinCode;
check(post('join', { token: kid.token, code: oldCode, studentId: '90002', name: 'n', classRoom: 'ม.2/1', number: '1' }).error.includes('จบแล้ว'), 'เทอมจบแล้วสมัครไม่ได้');
// แผนไม่เกินวันจบเทอม
const eid = () => T('courseRoom').students.find(s => s.studentId === '90002').enrollId;
const unit = T('saveUnit', { title: 'u', published: true, weeks: 52 }).unitId;
check(!T('setPlan', { enrollId: eid(), startDate: today, endDate: ctx.plan_addDays_(term.end, 1) }).ok, 'ตั้งวันสิ้นสุดเกินเทอมไม่ได้');
check(T('setPlan', { enrollId: eid(), startDate: today }).ok, 'ตั้งวันเริ่ม');
const plan = ctx.plan_for_(ctx.plan_enrollment_(cid, 'w2@bp-school.ac.th'), ctx.content_units_(cid));
check(plan.endDate === term.end, 'วันสิ้นสุดถูกตัดที่วันจบเทอม');

// ---------- แก้เฉลยแล้วตรวจใหม่ ----------
const quiz = T('saveWork', { title: 'q', maxScore: 1, mode: 'quiz', published: true, settings: { leave: 'none', shuffle: false }, blocks: [
  { type: 'mcq', text: 'a', points: 2, options: ['x', 'y'], correct: 0 }, { type: 'tf', text: 'b', points: 1, correct: true }, { type: 'fill', text: 'c', points: 1, answers: ['แมว'] }] });
check(quiz.ok && quiz.workId, 'สร้างแบบทดสอบ');
T('saveItem', { unitId: unit, kind: 'work', refId: quiz.workId, required: true });
const K = (a, b = {}) => post(a, { token: kid.token, courseId: cid, workId: quiz.workId, ...b });
const start = K('quizStart');
check(start.ok, 'เริ่มทำ');
const blocks = () => ctx.work_blocks_(ctx.work_list_(cid).find(w => w.workId === quiz.workId));
ctx.db_reset_();
const [a, b, c] = blocks();
const answers = { [a.id]: 1, [b.id]: true, [c.id]: 'หมา' };
check(K('quizSubmit', { answers }).ok, 'ส่งคำตอบ');
const score = () => T('workDetail', { workId: quiz.workId }).students.find(s => s.studentId === '90002').sub.score;
check(Number(score()) === 1, 'คะแนนก่อนแก้เฉลย ' + score());
check(!post('regradeQuiz', { token: kid.token, courseId: cid, workId: quiz.workId, keys: {} }).ok, 'นักเรียนตรวจใหม่ไม่ได้');
const re = T('regradeQuiz', { workId: quiz.workId, keys: { [a.id]: { correct: 1 }, [c.id]: { answers: ['หมา', 'สุนัข'] } } });
check(re.ok && re.changed === 1 && Number(score()) === 4, 'ตรวจใหม่ได้คะแนนตามเฉลยใหม่ ' + score());
check(!T('regradeQuiz', { workId: quiz.workId, keys: { [a.id]: { correct: 7 } } }).ok, 'เฉลยผิดรูปแบบ');
T('regradeQuiz', { workId: quiz.workId, keys: { [b.id]: { correct: false, free: true } } });
check(Number(score()) === 4, 'ให้คะแนนข้อนี้ทุกคน');
ctx.db_reset_();
const kept = blocks();
check(kept[1].free === true && kept[1].correct === false, 'เก็บเฉลยใหม่');
check(T('saveWork', { workId: quiz.workId, title: 'q2', maxScore: 1, mode: 'quiz', published: true, settings: { leave: 'none' }, blocks: kept }).ok, 'หลังตรวจใหม่ยังแก้ชื่อได้');
const enroll = () => T('workDetail', { workId: quiz.workId }).students.find(s => s.studentId === '90002').enrollId;
T('grade', { workId: quiz.workId, rows: [{ enrollId: enroll(), score: 0.5 }] });
const re2 = T('regradeQuiz', { workId: quiz.workId, keys: { [a.id]: { correct: 0 } } });
check(re2.changed === 0 && re2.kept === 1 && Number(score()) === 0.5, 'ไม่ทับคะแนนที่ครูแก้เอง');

// ---------- ปิดวิชา ----------
const sheetWork = T('saveWork', { title: 's', maxScore: 10, mode: 'submit', published: true, blocks: [{ type: 'essay', text: 'ตอบ' }] }).workId;
T('saveItem', { unitId: unit, kind: 'work', refId: sheetWork, required: true });
ctx.db_reset_();
const eq = ctx.work_blocks_(ctx.work_list_(cid).find(w => w.workId === sheetWork))[0].id;
const send = () => post('submit', { token: kid.token, courseId: cid, workId: sheetWork, answers: { [eq]: 'ok' } });
check(!post('closeCourse', { token: kid.token, courseId: cid, closed: true }).ok, 'นักเรียนปิดวิชาไม่ได้');
check(T('closeCourse', { closed: true }).course.closed, 'ปิดวิชา');
check(send().error === ctx.COURSE_CLOSED || send().error.includes('ปิดแล้ว'), 'ปิดแล้วส่งงานไม่ได้');
check(post('join', { token: late.token, code, studentId: '90003', name: 'n', classRoom: 'ม.2/1', number: '1' }).error.includes('ปิดแล้ว'), 'ปิดแล้วลงทะเบียนไม่ได้');
check(post('myPath', { token: kid.token, courseId: cid }).course.closed, 'นักเรียนยังเปิดดูได้');
check(!T('grade', { workId: quiz.workId, rows: [{ enrollId: enroll(), score: 1 }] }).ok, 'ปิดแล้วแก้คะแนนไม่ได้');
check(!T('deleteWork', { workId: sheetWork }).ok, 'ปิดแล้วลบงานไม่ได้');
check(post('quizStart', { token: join('w5', '90005')[0].token, courseId: cid, workId: quiz.workId }).ok === false, 'คนนอกห้องเริ่มทำไม่ได้');
const kid2 = login('w4@bp-school.ac.th');
check(post('quizStart', { token: kid2.token, courseId: cid, workId: quiz.workId }).error === ctx.COURSE_CLOSED || post('quizStart', { token: kid2.token, courseId: cid, workId: quiz.workId }).error.includes('ปิดแล้ว'), 'ปิดแล้วเริ่มทำแบบทดสอบไม่ได้');
check(T('setOverride', { enrollId: enroll(), override: 'ร' }).ok, 'ตั้ง ร ได้');
check(send().ok, 'คนติด ร ส่งงานได้');
check(T('grade', { workId: quiz.workId, rows: [{ enrollId: enroll(), score: 1 }] }).ok, 'ให้คะแนนคนติด ร ได้');
check(!T('closeCourse', { closed: false }).course.closed, 'เปิดวิชากลับได้');
}
// ---------- ผู้ดูแลเพิ่มปีการศึกษาและตั้งวันเปิดปิดเทอม ----------
{
const boss = login('owner@gmail.com', { hd: undefined }), t = login('t2@bp-school.ac.th');
const L = who => post('terms', { token: who.token });
check(L(boss).custom === false, 'ยังไม่เพิ่มปี ใช้รายการอัตโนมัติ');
check(!post('addYear', { token: t.token, year: 2572 }).ok, 'ครูเพิ่มปีไม่ได้');
check(!post('addYear', { token: boss.token, year: 25 }).ok && !post('addYear', { token: boss.token, year: 'abc' }).ok, 'ปีไม่ถูกต้อง');
check(post('addYear', { token: boss.token, year: 2572 }).ok, 'เพิ่มปีการศึกษา 2572');
let r = L(t);
check(r.custom && r.terms.length === 2 && r.terms[0].key === '1/2572' && r.terms[1].end === '2030-03-31', 'ได้ 2 เทอมตามวันมาตรฐาน');
check(!post('addYear', { token: boss.token, year: 2572 }).ok, 'เพิ่มปีซ้ำไม่ได้');
const sv = b => post('saveTerm', { token: boss.token, termKey: '1/2572', ...b });
check(!sv({ start: '2029-05-20', end: '2029-05-01' }).ok, 'ปิดก่อนเปิดไม่ได้');
check(!sv({ start: '2029-05-20' }).ok, 'ต้องใส่วันเปิดและปิดให้ครบ');
check(sv({ start: '2029-05-16', end: '2029-10-10' }).ok, 'แก้วันเปิดปิดเทอม');
check(!sv({ start: '2029-05-16', end: '2029-10-10', regStart: '2029-05-01', regEnd: '2029-10-11' }).ok, 'ปิดรับหลังปิดเทอมไม่ได้');
check(sv({ regStart: '2029-05-01', regEnd: '2029-05-20' }).ok, 'ตั้งช่วงรับโดยไม่แตะวันเทอม');
const one = L(t).terms.find(x => x.key === '1/2572');
check(one.start === '2029-05-16' && one.end === '2029-10-10' && one.regEnd === '2029-05-20', 'เก็บวันที่ครบ');
check(!post('saveTerm', { token: boss.token, termKey: '1/2501', start: '2029-05-16', end: '2029-10-10' }).ok, 'เทอมที่ไม่ได้เพิ่ม แก้วันไม่ได้');
// ครูเลือกเทอมนี้ แล้ววันจบเทอมที่ตั้งไว้ใช้จริง
const c2 = post('createCourse', { token: t.token, title: 'ปีใหม่', term: '2/2572' }).courseId;
check(!post('hideTerm', { token: t.token, termKey: '1/2572', hidden: true }).ok, 'ครูซ่อนเทอมไม่ได้');
check(post('hideTerm', { token: boss.token, termKey: '1/2572', hidden: true }).ok, 'ซ่อนเทอมที่ไม่มีวิชา');
r = L(boss);
check(r.terms.length === 1 && r.hidden.length === 1 && L(t).hidden.length === 0, 'เทอมที่ซ่อนหายจากรายการ ผู้ดูแลเห็นแยก');
check(!post('hideTerm', { token: boss.token, termKey: '2/2572', hidden: true }).ok, 'มีวิชาใช้อยู่ ซ่อนไม่ได้');
check(post('hideTerm', { token: boss.token, termKey: '1/2572', hidden: false }).ok && L(t).terms.length === 2, 'เอากลับมาได้');
check(post('addYear', { token: boss.token, year: 2572 }).ok === false, 'ปีที่ซ่อนแล้วเอากลับ ไม่ซ้ำ');
// ปิดเทอม 2/2572 ให้เป็นอดีต: สมัครไม่ได้
post('saveTerm', { token: boss.token, termKey: '2/2572', start: '2020-01-01', end: '2020-02-01' });
const code2 = post('courseRoom', { token: t.token, courseId: c2 }).course.joinCode;
const st = login('late1@bp-school.ac.th');
check(post('join', { token: st.token, code: code2, studentId: '91001', name: 'n', classRoom: 'ม.2/1', number: '1' }).error.includes('จบแล้ว'), 'ใช้วันจบเทอมที่ผู้ดูแลตั้ง');
}
// ---------- หน้าแรกรวมทุกวิชา ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
post('inviteTeacher', { token: ow.token, email: 'home1@bp-school.ac.th', name: 'ครูบ้าน' });
const t = login('home1@bp-school.ac.th'), t2 = login('t2@bp-school.ac.th');
const today = ctx.plan_today_(), day = k => ctx.plan_addDays_(today, k);
const mk = title => {
  const id = post('createCourse', { token: t.token, title }).courseId;
  post('setRoom', { token: t.token, courseId: id, approval: 'auto' });
  return id;
};
const A = mk('วิชา A'), B = mk('วิชา B');
const codeOf = id => post('courseRoom', { token: t.token, courseId: id }).course.joinCode;
const kid = login('hk1@bp-school.ac.th'), kid2 = login('hk2@bp-school.ac.th');
const enter = (u, id, sid) => post('join', { token: u.token, code: codeOf(id), studentId: sid, name: 'น' + sid, classRoom: 'ม.2/1', number: '1' });
enter(kid, A, '92001'); enter(kid, B, '92001'); enter(kid2, A, '92002');
const mkWork = (course, title, due) => {
  const unit = post('saveUnit', { token: t.token, courseId: course, title: 'u' + title, published: true }).unitId;
  const w = post('saveWork', { token: t.token, courseId: course, title, maxScore: 10, mode: 'submit', published: true, dueAt: due, blocks: [{ type: 'essay', text: 'ตอบ' }] }).workId;
  post('saveItem', { token: t.token, courseId: course, unitId: unit, kind: 'work', refId: w, required: true });
  return w;
};
const ans2 = w => { ctx.db_reset_(); const b = ctx.work_blocks_(ctx.work_list_(A).find(x => x.workId === w))[0].id; return { [b]: 'ok' }; };
const soon = mkWork(A, 'ใกล้ส่ง', day(2) + ' 23:00'), far = mkWork(A, 'ไกล', day(30) + ' 23:00'), late = mkWork(B, 'เลยแล้ว', day(-2) + ' 23:00');
let h = post('myHome', { token: kid.token });
check(h.ok && h.todoTotal === 3, 'งานที่ต้องทำรวมทุกวิชา ' + h.todoTotal);
check(h.todo[0].title === 'เลยแล้ว' && h.todo[0].late && h.todo[0].courseTitle === 'วิชา B', 'เรียงตามกำหนดส่ง งานเลยกำหนดก่อน');
const ans = w => { ctx.db_reset_(); const b = ctx.work_blocks_(ctx.work_list_(w === soon || w === far ? A : B).find(x => x.workId === w))[0].id; return { [b]: 'ok' }; };
check(post('submit', { token: kid.token, courseId: A, workId: soon, answers: ans(soon) }).ok, 'ส่งงาน');
h = post('myHome', { token: kid.token });
check(h.todoTotal === 2 && h.week.works === 1, 'ส่งแล้วหายจากรายการ นับในสัปดาห์นี้');
check(post('myHome', { token: login('nobody@bp-school.ac.th').token }).todoTotal === 0, 'คนไม่มีวิชา ไม่มีงาน');
// ครู
let th = post('teacherHome', { token: t.token });
check(th.ok && th.waiting === 1 && th.queue[0].title === 'ใกล้ส่ง' && th.queue[0].courseTitle === 'วิชา A', 'งานรอตรวจรวม');
check(th.soon.length === 1 && th.soon[0].title === 'ใกล้ส่ง' && th.soon[0].missing === 1, 'งานใกล้ครบกำหนด: ยังไม่ส่ง 1 คน');
check(th.follow.some(f => f.name === 'น92001' && f.overdue === 1 && f.courseTitle === 'วิชา B'), 'ต้องตาม: ค้างงานเลยกำหนด');
const enr = th.queue[0].enrollId;
post('grade', { token: t.token, courseId: A, workId: soon, rows: [{ enrollId: enr, score: 9, feedback: 'ดีมาก' }] });
h = post('myHome', { token: kid.token });
check(h.latest.length === 1 && h.latest[0].score === 9 && h.latest[0].feedback === 'ดีมาก' && h.latest[0].maxScore === 10, 'ผลล่าสุดจากครู');
check(post('teacherHome', { token: t.token }).waiting === 0, 'ตรวจแล้วคิวว่าง');
check(!post('teacherHome', { token: t2.token }).queue.some(q => q.courseId === A), 'ครูอื่นไม่เห็นข้อมูลของวิชานี้');
check(!post('teacherHome', { token: kid.token }).ok, 'นักเรียนเรียกหน้าแรกครูไม่ได้');
const mu = post('saveUnit', { token: t.token, courseId: A, title: 'นัด', published: true }).unitId;
const meet = body => post('saveItem', { token: t.token, courseId: A, unitId: mu, kind: 'live', required: false, ...body });
check(!meet({ title: 'นัดพบ' }).ok, 'นัดหมายต้องมีวันเวลา');
check(meet({ title: 'นัดไกล', liveAt: day(40) + ' 10:00' }).ok && meet({ title: 'นัดแล้ว', liveAt: day(-1) + ' 10:00' }).ok, 'สร้างนัดหมายที่ไกลและที่ผ่านมาแล้ว');
check(meet({ title: 'นัดพบสัปดาห์หน้า', liveAt: day(5) + ' 10:00', note: 'กลุ่มไลน์ ม.2' }).ok, 'สร้างนัดหมายไม่มีลิงก์ได้ ช่องทางพิมพ์เอง');
h = post('myHome', { token: kid.token });
check(h.meets.length === 1 && h.meets[0].title === 'นัดพบสัปดาห์หน้า' && h.meets[0].note === 'กลุ่มไลน์ ม.2', 'นักเรียนเห็นนัดหมายที่จะถึงเท่านั้น');
check(post('teacherHome', { token: t.token }).meets.some(m => m.title === 'นัดพบสัปดาห์หน้า'), 'ครูเห็นนัดหมายที่จะถึง');
// ---- ขอเลื่อนกำหนดส่งและพักแผน ----
const dueOf = (u, course, w) => post('myWorks', { token: u.token, courseId: course }).works.find(x => x.workId === w).dueAt;
check(dueOf(kid2, A, far) === day(30) + ' 23:00', 'กำหนดเดิมของงานไกล');
const rq = (u, b) => post('requestExtension', { token: u.token, courseId: A, workId: far, ...b });
check(!rq(kid2, { newDue: day(31), reason: '' }).ok, 'ต้องมีเหตุผล');
check(!rq(kid2, { newDue: day(29), reason: 'ป่วย' }).ok, 'ขอเลื่อนไปก่อนกำหนดเดิมไม่ได้');
check(!rq(kid, { newDue: day(31), reason: 'x'.repeat(201) }).ok, 'เหตุผลยาวเกิน');
check(!post('requestExtension', { token: login('out1@bp-school.ac.th').token, courseId: A, workId: far, newDue: day(31), reason: 'ป่วย' }).ok, 'คนนอกห้องขอไม่ได้');
const first = rq(kid2, { newDue: day(35), reason: 'ไปแข่งกีฬา' });
check(first.ok && first.ext.status === 'pending', 'ขอเลื่อน');
check(!rq(kid2, { newDue: day(36), reason: 'อีกครั้ง' }).ok, 'ขอซ้อนระหว่างรอไม่ได้');
check(dueOf(kid2, A, far) === day(30) + ' 23:00', 'ยังไม่อนุมัติ กำหนดเดิม');
check(post('myWorks', { token: kid2.token, courseId: A }).works.find(x => x.workId === far).ext.status === 'pending', 'นักเรียนเห็นสถานะคำขอ');
let tb = post('teacherHome', { token: t.token });
check(tb.ext.length === 1 && tb.ext[0].title === 'ไกล' && tb.ext[0].newDue === day(35) && tb.ext[0].oldDue === day(30) && tb.ext[0].reason === 'ไปแข่งกีฬา', 'ครูเห็นคำขอ');
check(post('courseTeacherList' in {} ? '' : 'teacherCourses', { token: t.token }).courses.find(c => c.courseId === A).extPending === 1, 'การ์ดวิชามีจำนวนคำขอ');
check(!post('decideExtension', { token: t2.token, courseId: A, extId: first.ext.extId, approve: true }).ok, 'ครูอื่นอนุมัติไม่ได้');
check(!post('decideExtension', { token: kid2.token, courseId: A, extId: first.ext.extId, approve: true }).ok, 'นักเรียนอนุมัติเองไม่ได้');
check(post('decideExtension', { token: t.token, courseId: A, extId: first.ext.extId, approve: false }).ok, 'ไม่อนุมัติ');
check(dueOf(kid2, A, far) === day(30) + ' 23:00' && post('teacherHome', { token: t.token }).ext.length === 0, 'ไม่อนุมัติ กำหนดเดิม');
check(!post('decideExtension', { token: t.token, courseId: A, extId: first.ext.extId, approve: true }).ok, 'ตอบซ้ำไม่ได้');
const second = rq(kid2, { newDue: day(35), reason: 'ขอใหม่' });
check(second.ok && post('decideExtension', { token: t.token, courseId: A, extId: second.ext.extId, approve: true }).ok, 'ขอใหม่และอนุมัติ');
check(dueOf(kid2, A, far) === day(35) + ' 23:59' && dueOf(kid, A, far) === day(30) + ' 23:00', 'เลื่อนเฉพาะคนที่ได้รับอนุมัติ');
check(dueOf(kid2, A, far) !== undefined && post('progress', { token: t.token, courseId: A }).ok, 'หน้าครูยังทำงาน');
// ส่งหลังกำหนดเดิมแต่ไม่เลยกำหนดใหม่ ไม่นับว่าส่งช้า : จำลองกำหนดเดิมที่ผ่านไปแล้ว
const lateWork = mkWork(A, 'ช้าได้', day(-1) + ' 10:00');
check(post('submit', { token: kid.token, courseId: A, workId: lateWork, answers: ans2(lateWork) }).ok, 'ส่งงานเลยกำหนด');
check(post('myWorks', { token: kid.token, courseId: A }).works.find(x => x.workId === lateWork).sub.isLate === true, 'ส่งช้าถูกบันทึก');
const rq2 = post('requestExtension', { token: kid2.token, courseId: A, workId: lateWork, newDue: day(3), reason: 'ขอเลื่อน' });
check(rq2.ok && post('decideExtension', { token: t.token, courseId: A, extId: rq2.ext.extId, approve: true }).ok, 'ขอเลื่อนงานที่เลยกำหนด');
check(post('submit', { token: kid2.token, courseId: A, workId: lateWork, answers: ans2(lateWork) }).ok && post('myWorks', { token: kid2.token, courseId: A }).works.find(x => x.workId === lateWork).sub.isLate === false, 'ส่งในกำหนดใหม่ ไม่นับว่าช้า');
// พักแผน
const en2 = post('courseRoom', { token: t.token, courseId: A }).students.find(s => s.studentId === '92002').enrollId;
check(!post('setPause', { token: t2.token, courseId: A, enrollId: en2, pauseStart: day(1), pauseEnd: day(10) }).ok, 'ครูอื่นพักแผนไม่ได้');
check(!post('setPause', { token: t.token, courseId: A, enrollId: en2, pauseStart: day(10), pauseEnd: day(1) }).ok, 'วันสิ้นสุดก่อนวันเริ่ม');
check(!post('setPause', { token: t.token, courseId: A, enrollId: en2, pauseStart: day(1) }).ok, 'ต้องมีวันสิ้นสุด');
check(!post('setPause', { token: t.token, courseId: A, enrollId: en2, pauseStart: day(1), pauseEnd: day(400) }).ok, 'พักเกิน 180 วัน');
const before = dueOf(kid2, A, soon);
check(post('setPause', { token: t.token, courseId: A, enrollId: en2, pauseStart: day(1), pauseEnd: day(10) }).ok, 'พักแผน 10 วัน');
check(dueOf(kid2, A, soon) === ctx.plan_addDays_(before.slice(0, 10), 10) + before.slice(10), 'กำหนดส่งหลังวันพักเลื่อน 10 วัน');
check(dueOf(kid, A, soon) === before, 'คนอื่นไม่ถูกเลื่อน');
check(dueOf(kid2, A, far) === day(40) + ' 23:00', 'พักแผนแล้วกำหนดเดิมเลื่อนเลยวันที่ขอ ใช้วันที่ไกลกว่า');
check(post('setPause', { token: t.token, courseId: A, enrollId: en2, pauseStart: '' }).ok && dueOf(kid2, A, soon) === before, 'ยกเลิกพักแผน');
post('closeCourse', { token: t.token, courseId: B, closed: true });
check(post('myHome', { token: kid.token }).todoTotal === 1 && post('teacherHome', { token: t.token }).follow.length === 0, 'วิชาที่ปิดแล้วไม่นับ');
}
// ---------- เกณฑ์จบวิชา ประกาศผล ล็อกคะแนน ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
post('inviteTeacher', { token: ow.token, email: 'crit1@bp-school.ac.th', name: 'ครูเกณฑ์' });
const t = login('crit1@bp-school.ac.th');
const C = post('createCourse', { token: t.token, title: 'เกณฑ์' }).courseId;
post('setRoom', { token: t.token, courseId: C, approval: 'auto' });
const cc = post('courseRoom', { token: t.token, courseId: C }).course.joinCode;
const a = login('cr1@bp-school.ac.th'), b = login('cr2@bp-school.ac.th');
[a, b].forEach((u, i) => post('join', { token: u.token, code: cc, studentId: '9300' + i, name: 'น' + i, classRoom: 'ม.2/1', number: String(i + 1) }));
const T = (x, y = {}) => post(x, { token: t.token, courseId: C, ...y });
const unit = T('saveUnit', { title: 'หน่วย', published: true }).unitId;
const mk = (title, req) => {
  const w = T('saveWork', { title, maxScore: 10, mode: 'submit', published: true, blocks: [{ type: 'essay', text: 'ตอบ' }] }).workId;
  T('saveItem', { unitId: unit, kind: 'work', refId: w, required: req });
  return w;
};
const w1 = mk('บังคับ', true), w2 = mk('เสริม', false);
const ansFor = w => { ctx.db_reset_(); return { [ctx.work_blocks_(ctx.work_list_(C).find(x => x.workId === w))[0].id]: 'ok' }; };
const sub = (u, w) => post('submit', { token: u.token, courseId: C, workId: w, answers: ansFor(w) });
const s1 = sub(a, w1); check(s1.ok, 'ส่งงาน ' + JSON.stringify(s1)); check(sub(a, w2).ok && sub(b, w2).ok, 'ส่งงาน 2');
const ens = T('workDetail', { workId: w1 }).students;
const enA = ens.find(s => s.name === 'น0').enrollId, enB = ens.find(s => s.name === 'น1').enrollId;
check(T('grade', { workId: w1, rows: [{ enrollId: enA, score: 8 }] }).ok && T('grade', { workId: w2, rows: [{ enrollId: enA, score: 10 }, { enrollId: enB, score: 10 }] }).ok, 'ให้คะแนน');
const base = { categories: [], mins: [80, 75, 70, 65, 60, 55, 50], passMin: 50, type: 'grade' };
check(!T('saveGradeConfig', { config: { ...base, criteria: { submitPct: 150 } } }).ok, 'เกณฑ์เกิน 100 ไม่ได้');
check(!post('saveGradeConfig', { token: t.token, courseId: A_OTHER(), config: base }).ok, 'ไม่ใช่เจ้าของวิชาตั้งเกณฑ์ไม่ได้');
function A_OTHER() { return 'course_none'; }
check(T('gradeBook', { final: true }).rows.every(r => !r.criteria), 'ไม่ตั้งเกณฑ์ ไม่มีผลประเมิน');
check(T('saveGradeConfig', { config: { ...base, showGrade: true, criteria: { submitPct: 100, scorePct: 70, requireAll: true } } }).ok, 'ตั้งเกณฑ์');
let bk = T('gradeBook', { final: true }).rows;
const rA = bk.find(r => r.enrollId === enA), rB = bk.find(r => r.enrollId === enB);
check(rA.criteria.pass && rA.criteria.checks.length === 3, 'ผ่านครบทุกข้อ');
check(!rB.criteria.pass && rB.criteria.checks.filter(c => !c.ok).map(c => c.key).sort().join() === 'required,score,submit', 'ไม่ผ่านทุกข้อ');
const mine = post('myWorks', { token: b.token, courseId: C });
check(mine.criteria.checks.length === 3 && !mine.criteria.pass, 'นักเรียนเห็นสถานะเกณฑ์ของตัวเอง');
check(!post('markIncomplete', { token: a.token, courseId: C }).ok, 'นักเรียนตั้ง ร ไม่ได้');
const mk1 = T('markIncomplete');
check(mk1.ok && mk1.count === 1, 'ตั้ง ร ให้คนที่ไม่ผ่าน 1 คน');
check(T('gradeBook', { final: true }).rows.find(r => r.enrollId === enB).result === 'ร', 'ผลเป็น ร');
check(!post('announceResult', { token: a.token, courseId: C, announce: true }).ok, 'นักเรียนประกาศผลไม่ได้');
check(T('announceResult', { announce: true }).ok && !T('announceResult', { announce: true }).ok, 'ประกาศผลได้ครั้งเดียว');
check(!T('grade', { workId: w1, rows: [{ enrollId: enB, score: 5 }] }).ok, 'ล็อก: ให้คะแนนไม่ได้');
check(!T('setOverride', { enrollId: enB, override: '' }).ok && !T('markIncomplete').ok, 'ล็อก: เปลี่ยนผลไม่ได้');
check(!T('saveGradeConfig', { config: base }).ok, 'ล็อก: แก้เกณฑ์ไม่ได้');
const seen = post('myWorks', { token: b.token, courseId: C });
check(seen.grade.announced === true && seen.grade.result === 'ร', 'นักเรียนเห็นผลที่ประกาศแล้ว');
check(T('announceResult', { announce: false }).ok, 'ยกเลิกประกาศ');
check(T('setOverride', { enrollId: enB, override: '' }).ok, 'ปลดล็อกแล้วแก้ได้');
check(!post('announceResult', { token: t.token, courseId: C, announce: false }).ok, 'ยกเลิกซ้ำไม่ได้');
}
// ---------- ภาพรวมนักเรียน: วิชาค้างจากเทอมก่อน แก้ข้อมูลลงทะเบียน ผลรวม ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
post('inviteTeacher', { token: ow.token, email: 'ov1@bp-school.ac.th', name: 'ครูภาพรวม' });
const t = login('ov1@bp-school.ac.th'), kid = login('ov-k@bp-school.ac.th'), kid2 = login('ov-k2@bp-school.ac.th');
const mkc = title => { const id = post('createCourse', { token: t.token, title }).courseId; post('setRoom', { token: t.token, courseId: id, approval: 'auto' }); return id; };
const NOW = mkc('วิชาเทอมนี้'), OLD = mkc('วิชาเก่า'), DONE = mkc('วิชาเก่าที่จบแล้ว');
const cd = id => post('courseRoom', { token: t.token, courseId: id }).course.joinCode;
const enter = (u, id, sid) => post('join', { token: u.token, code: cd(id), studentId: sid, name: 'ภ' + sid, classRoom: 'ม.2/1', number: '1' });
[NOW, OLD, DONE].forEach(id => enter(kid, id, '94001'));
const setTerm = (id, term) => { ctx.db_reset_(); const c = ctx.db_rows_('Courses').find(r => r.courseId === id); c.term = term; ctx.db_update_('Courses', c._row, c); ctx.db_reset_(); };
setTerm(OLD, '1/2568'); setTerm(DONE, '1/2568');
let h = post('myHome', { token: kid.token });
check(h.courses.length === 3 && h.courses.filter(c => c.carry).length === 2, 'เทอมก่อนที่ยังไม่ประกาศผลถือว่าค้าง');
check(h.reminders.filter(r => r.kind === 'carry').length === 2 && h.reminders[0].kind === 'carry', 'เตือนวิชาค้างก่อนเรื่องอื่น');
const wk = id => post('saveWork', { token: t.token, courseId: id, title: 'งาน', maxScore: 10, mode: 'manual', published: true }).workId;
const wOld = wk(OLD), wDone = wk(DONE);
const enOf = id => post('courseRoom', { token: t.token, courseId: id }).students[0].enrollId;
check(post('grade', { token: t.token, courseId: DONE, workId: wDone, rows: [{ enrollId: enOf(DONE), score: 9 }] }).ok, 'ให้คะแนนวิชาที่จบ');
check(post('announceResult', { token: t.token, courseId: DONE, announce: true }).ok, 'ประกาศผลวิชาเก่า');
h = post('myHome', { token: kid.token });
check(h.courses.length === 2 && !h.courses.some(c => c.courseId === DONE), 'วิชาเก่าที่ผ่านและประกาศแล้วไม่แสดงบนภาพรวม');
check(post('setOverride', { token: t.token, courseId: OLD, enrollId: enOf(OLD), override: 'ร' }).ok && post('announceResult', { token: t.token, courseId: OLD, announce: true }).ok, 'ประกาศผลเป็น ร');
h = post('myHome', { token: kid.token });
check(h.courses.find(c => c.courseId === OLD).carry && h.courses.find(c => c.courseId === OLD).result === 'ร', 'ผล ร ยังค้างอยู่');
check(h.term.key === ctx.term_keyOf_(ctx.plan_today_()) && Array.isArray(h.timeline), 'มีภาคเรียนปัจจุบันและไทม์ไลน์');
const rs = post('myResults', { token: kid.token });
check(rs.ok && rs.results.length === 3 && rs.results.find(r => r.courseId === DONE).grade.announced === true, 'ผลการเรียนรวมทุกวิชา');
check(post('myResults', { token: login('nobody2@bp-school.ac.th').token }).results.length === 0, 'คนไม่มีวิชา ผลว่าง');
// แก้ข้อมูลลงทะเบียน
post('setRoom', { token: t.token, courseId: NOW, approval: 'manual' });
enter(kid2, NOW, '94002');
const edit = b => post('editEnrollment', { token: kid2.token, courseId: NOW, studentId: '94002', name: 'ชื่อใหม่', classRoom: 'ม.2/2', number: '5', ...b });
check(!edit({ studentId: '12' }).ok, 'เลขประจำตัวต้อง 5 หลัก');
check(!edit({ studentId: '94001' }).ok, 'เลขประจำตัวซ้ำกับคนอื่นไม่ได้');
check(edit().ok && post('myCourses', { token: kid2.token }).enrollments[0].name === 'ชื่อใหม่', 'แก้ข้อมูลระหว่างรออนุมัติ');
check(!post('editEnrollment', { token: kid.token, courseId: NOW, studentId: '94001', name: 'x', classRoom: 'ม.2/1', number: '1' }).ok, 'อนุมัติแล้วแก้เองไม่ได้');
check(!post('editEnrollment', { token: login('nobody3@bp-school.ac.th').token, courseId: NOW, studentId: '94003', name: 'x', classRoom: 'ม.2/1', number: '1' }).ok, 'ไม่ได้ลงทะเบียนแก้ไม่ได้');
check(!post('leaveCourse', { token: kid.token, courseId: NOW }).ok, 'ไม่มีคำสั่งถอนวิชา');
}
// ---------- คัดลอกวิชาและแชร์โครงสร้าง ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
['cp1', 'cp2'].forEach(n => post('inviteTeacher', { token: ow.token, email: n + '@bp-school.ac.th', name: 'ครู' + n }));
const a = login('cp1@bp-school.ac.th'), b = login('cp2@bp-school.ac.th'), kid = login('cp-k@bp-school.ac.th');
const A = post('createCourse', { token: a.token, title: 'ต้นฉบับ', code: 'ง22101', term: '2/2569' }).courseId;
const TA = (x, y = {}) => post(x, { token: a.token, courseId: A, ...y });
post('setRoom', { token: a.token, courseId: A, approval: 'auto' });
const cc = TA('courseRoom').course.joinCode;
post('join', { token: kid.token, code: cc, studentId: '95001', name: 'น', classRoom: 'ม.2/1', number: '1' });
check(TA('saveGradeConfig', { config: { categories: [{ name: 'เก็บ', weight: 100 }], mins: [80, 75, 70, 65, 60, 55, 50], passMin: 50, criteria: { submitPct: 60 } } }).ok, 'ตั้งเกณฑ์ต้นฉบับ');
const cat = TA('gradeBook').config.categories[0].id;
const u1 = TA('saveUnit', { title: 'หน่วย 1', published: true }).unitId;
const w1 = TA('saveWork', { title: 'ใบงาน 1', maxScore: 10, mode: 'submit', categoryId: cat, published: true, dueAt: '2026-12-31 23:00', blocks: [{ type: 'essay', text: 'ตอบ' }] }).workId;
check(TA('saveItem', { unitId: u1, kind: 'work', refId: w1, required: true }).ok && TA('saveItem', { unitId: u1, kind: 'live', title: 'นัด', liveAt: '2026-12-20 10:00', url: 'https://x.example/m' }).ok && TA('saveItem', { unitId: u1, kind: 'video', title: 'คลิป', url: 'https://www.youtube.com/watch?v=abcdefghijk' }).ok, 'เตรียมเนื้อหา');
check(TA('saveCourseInfo', { info: { title: 'ต้นฉบับ', contact: 'ไลน์ครู', about: 'อธิบาย' } }).ok, 'ข้อมูลรายวิชา');
check(!post('copyCourse', { token: b.token, courseId: A }).ok, 'ครูอื่นคัดลอกก่อนแชร์ไม่ได้');
check(!post('shareStructure', { token: b.token, courseId: A, shared: true }).ok, 'ครูอื่นตั้งแชร์ให้ไม่ได้');
check(!post('copyCourse', { token: kid.token, courseId: A }).ok, 'นักเรียนคัดลอกไม่ได้');
const c1 = post('copyCourse', { token: a.token, courseId: A, title: 'ต้นฉบับ ปี 2570', term: '1/2570' });
check(c1.ok && c1.units === 1 && c1.works === 1 && c1.items === 3, 'ครูคัดลอกวิชาตัวเอง');
const N = (x, y = {}) => post(x, { token: a.token, courseId: c1.courseId, ...y });
const ct = N('content');
check(ct.units.length === 1 && ct.units[0].published === false && ct.units[0].items.length === 3, 'หน่วยที่คัดลอกเป็นฉบับร่าง');
const items = ct.units[0].items, live = items.find(i => i.kind === 'live'), wk = items.find(i => i.kind === 'work');
check(live.liveAt === '' && live.url === '' && wk.refId !== w1 && N('workDetail', { workId: wk.refId }).ok, 'ล้างวันนัดและผูกใบงานใหม่');
check(N('works').works.every(w => w.dueAt === '') && N('works').works[0].workId !== w1, 'ล้างกำหนดส่ง');
const gb = N('gradeBook').config;
check(gb.categories[0].id === cat && gb.criteria.submitPct === 60 && gb.announcedAt === 0, 'คัดลอกเกณฑ์คะแนนและเกณฑ์จบวิชา');
check(N('courseRoom').students.length === 0 && N('courseRoom').course.joinCode !== cc && N('courseRoom').course.term === '1/2570', 'ไม่คัดลอกนักเรียน รหัสเชิญใหม่');
check(TA('works').works.some(w => w.workId === w1 && w.dueAt === '2026-12-31 23:00'), 'ต้นฉบับไม่เปลี่ยน');
// แชร์
check(post('copySources', { token: b.token }).shared.length === 0, 'ยังไม่แชร์ ครูอื่นไม่เห็น');
check(TA('shareStructure', { shared: true }).shared === true, 'แชร์โครงสร้าง');
const src = post('copySources', { token: b.token });
check(src.shared.length === 1 && src.shared[0].title === 'ต้นฉบับ' && src.mine.length === 0, 'ครูอื่นเห็นวิชาที่แชร์');
check(!post('copySources', { token: kid.token }).ok, 'นักเรียนดูคลังแชร์ไม่ได้');
const c2 = post('copyCourse', { token: b.token, courseId: A });
check(c2.ok && post('courseRoom', { token: b.token, courseId: c2.courseId }).course.title === 'สำเนา ต้นฉบับ', 'ครูอื่นคัดลอกวิชาที่แชร์ได้');
const i2 = post('courseInfo', { token: b.token, courseId: c2.courseId }).info, i1 = post('courseInfo', { token: a.token, courseId: c1.courseId }).info;
check(i2.about === 'อธิบาย' && i2.contact === '' && i1.contact === 'ไลน์ครู', 'คัดลอกคำอธิบาย แต่ไม่คัดลอกช่องทางติดต่อของครูท่านอื่น');
check(!post('courseRoom', { token: a.token, courseId: c2.courseId }).ok, 'สำเนาเป็นของผู้คัดลอก');
check(TA('shareStructure', { shared: false }).ok && !post('copyCourse', { token: b.token, courseId: A }).ok, 'ยกเลิกแชร์แล้วคัดลอกไม่ได้');
check(post('copyCourse', { token: a.token, courseId: A, title: 'x'.repeat(300) }).ok, 'ชื่อยาวเกินถูกตัด');
}
// ---------- แจ้งผลทางอีเมล ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
post('inviteTeacher', { token: ow.token, email: 'ml1@bp-school.ac.th', name: 'ครูเมล' });
const t = login('ml1@bp-school.ac.th'), k1 = login('ml-a@bp-school.ac.th'), k2 = login('ml-b@bp-school.ac.th'), k3 = login('ml-c@bp-school.ac.th');
const C = post('createCourse', { token: t.token, title: 'วิชาเมล', term: '2/2569' }).courseId;
const T = (x, y = {}) => post(x, { token: t.token, courseId: C, ...y });
const queued = () => ctx.db_rows_('Outbox').filter(m => m.status === 'queued');
const all = () => { ctx.db_reset_(); return ctx.db_rows_('Outbox'); };
while (ctx.mail_flush_() > 0) {} // ส่งที่ค้างจากการทดสอบก่อนหน้าให้หมดก่อน
ctx.db_reset_(); const base = all().length;
T('setRoom', { approval: 'auto' });
const cd = T('courseRoom').course.joinCode;
const join = (u, id) => post('join', { token: u.token, code: cd, studentId: id, name: 'นร' + id, classRoom: 'ม.2/1', number: '1' });
join(k1, '96001');
let q = all().slice(base);
check(q.length === 1 && q[0].email === 'ml-a@bp-school.ac.th' && q[0].status === 'queued' && q[0].subject.includes('วิชาเมล') && q[0].body.includes('ไม่ต้องตอบกลับ'), 'เข้าห้องอัตโนมัติ เข้าคิวอีเมลถึงเจ้าตัว');
check(!JSON.stringify(q).includes('kt_') && !JSON.stringify(q).includes('SPREADSHEET'), 'อีเมลไม่มีรหัสลับ');
T('setRoom', { approval: 'manual' });
join(k2, '96002'); join(k3, '96003');
q = all().slice(base);
check(q.length === 2 && q.filter(m => m.kind === 'join').length === 1 && q.find(m => m.kind === 'join').email === 'ml1@bp-school.ac.th', 'รออนุมัติ: ไม่ส่งถึงนักเรียน แต่แจ้งครู 1 ฉบับรวมกัน');
check(q.find(m => m.kind === 'join').body.includes('รออนุมัติ 2 คน') && q.find(m => m.kind === 'join').body.includes('teacher.html'), 'อีเมลครูรวมจำนวนคนรอ มีลิงก์หน้าครู');
const room = T('courseRoom').students;
check(post('decide', { token: t.token, enrollId: room.find(s => s.studentId === '96002').enrollId, decision: 'approved' }).ok, 'อนุมัติ');
check(post('decide', { token: t.token, enrollId: room.find(s => s.studentId === '96003').enrollId, decision: 'rejected' }).ok, 'ไม่อนุมัติ');
q = all().slice(base);
check(q.length === 4 && q.some(m => m.email === 'ml-b@bp-school.ac.th' && m.subject.includes('สำเร็จ')) && q.some(m => m.email === 'ml-c@bp-school.ac.th' && m.subject.includes('ยังไม่อนุมัติ')), 'อนุมัติและไม่อนุมัติ มีอีเมลถูกคน');
// ส่งจริง
mails.length = 0;
check(ctx.mail_flush_() === 4 && mails.length === 4 && all().slice(base).every(m => m.status === 'sent'), 'ตัวตั้งเวลาส่งอีเมลที่เข้าคิว');
check(ctx.mail_flush_() === 0 && mails.length === 4, 'ส่งแล้วไม่ส่งซ้ำ');
// ประกาศผล: ผู้ได้ ร ได้ข้อความแก้ไข
const w = T('saveWork', { title: 'งาน', maxScore: 10, mode: 'manual', published: true }).workId;
const en = T('courseRoom').students;
const enA = en.find(s => s.studentId === '96001').enrollId, enB = en.find(s => s.studentId === '96002').enrollId;
check(T('grade', { workId: w, rows: [{ enrollId: enA, score: 9 }, { enrollId: enB, score: 2 }] }).ok && T('setOverride', { enrollId: enB, override: 'ร' }).ok, 'ให้คะแนนและตั้ง ร');
ctx.db_reset_(); const before = all().length;
check(T('announceResult', { announce: true }).ok, 'ประกาศผล');
q = all().slice(before);
check(q.length === 2 && q.find(m => m.email === 'ml-a@bp-school.ac.th').body.includes('เกรด 4') && q.find(m => m.email === 'ml-b@bp-school.ac.th').body.includes('ร (รอการแก้ไข') && q.find(m => m.email === 'ml-b@bp-school.ac.th').body.includes('ไม่มีกำหนดวันตายตัว'), 'ประกาศผลส่งผลรายคน ผล ร มีคำแนะนำ');
// โควตาและความล้มเหลว
mails.length = 0; ctx.quota = 1;
check(ctx.mail_flush_() === 1 && mails.length === 1 && queued().length === 1, 'เกินโควตา ส่งได้เท่าที่เหลือ ที่เหลือรอวันถัดไป');
ctx.quota = 100; ctx.mailFail = true;
ctx.mail_flush_(); ctx.mail_flush_(); ctx.mail_flush_();
check(queued().length === 0 && all().filter(m => m.status === 'failed').length === 1, 'ส่งไม่สำเร็จครบ 3 ครั้งแล้วหยุด');
ctx.mailFail = false;
// ล้างรายการเก่า
const old = all().find(m => m.status === 'sent'); old.createdAt = Date.now() - 10 * 86400000; ctx.db_update_('Outbox', old._row, old);
const n0 = all().length; ctx.mail_clean_();
check(all().length === n0 - 1, 'ล้างอีเมลที่ส่งแล้วเกิน 7 วัน');
}
// ---------- ประกาศผลแล้วปิดรับงาน ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
post('inviteTeacher', { token: ow.token, email: 'lk1@bp-school.ac.th', name: 'ครูล็อก' });
const t = login('lk1@bp-school.ac.th'), a = login('lk-a@bp-school.ac.th'), b = login('lk-b@bp-school.ac.th');
const C = post('createCourse', { token: t.token, title: 'ล็อก' }).courseId;
post('setRoom', { token: t.token, courseId: C, approval: 'auto' });
const cd = post('courseRoom', { token: t.token, courseId: C }).course.joinCode;
[a, b].forEach((u, i) => post('join', { token: u.token, code: cd, studentId: '9700' + i, name: 'ล' + i, classRoom: 'ม.2/1', number: String(i + 1) }));
const unit = post('saveUnit', { token: t.token, courseId: C, title: 'u', published: true }).unitId;
const w = post('saveWork', { token: t.token, courseId: C, title: 'ใบงาน', maxScore: 10, mode: 'submit', published: true, blocks: [{ type: 'essay', text: 'ตอบ' }] }).workId;
post('saveItem', { token: t.token, courseId: C, unitId: unit, kind: 'work', refId: w, required: true });
const ans = () => { ctx.db_reset_(); return { [ctx.work_blocks_(ctx.work_list_(C).find(x => x.workId === w))[0].id]: 'ok' }; };
const en = post('courseRoom', { token: t.token, courseId: C }).students;
check(post('setOverride', { token: t.token, courseId: C, enrollId: en.find(s => s.studentId === '97001').enrollId, override: 'ร' }).ok, 'ตั้ง ร ให้คนที่สอง');
check(post('announceResult', { token: t.token, courseId: C, announce: true }).ok, 'ประกาศผล');
const r1 = post('submit', { token: a.token, courseId: C, workId: w, answers: ans() });
check(!r1.ok && r1.error.includes('ประกาศผลแล้ว'), 'ประกาศผลแล้วนักเรียนส่งงานไม่ได้');
check(post('submit', { token: b.token, courseId: C, workId: w, answers: ans() }).ok, 'คนที่ติด ร ยังส่งงานแก้ได้');
check(post('announceResult', { token: t.token, courseId: C, announce: false }).ok && post('submit', { token: a.token, courseId: C, workId: w, answers: ans() }).ok, 'ยกเลิกประกาศแล้วส่งได้อีก');
}
// ---------- ลบข้อมูลถาวร ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
['dl1', 'dl2'].forEach(n => post('inviteTeacher', { token: ow.token, email: n + '@bp-school.ac.th', name: 'ครู' + n }));
const t = login('dl1@bp-school.ac.th'), t2 = login('dl2@bp-school.ac.th'), a = login('dl-a@bp-school.ac.th'), b = login('dl-b@bp-school.ac.th');
const mkc = title => { const id = post('createCourse', { token: t.token, title }).courseId; post('setRoom', { token: t.token, courseId: id, approval: 'auto' }); return id; };
const X = mkc('วิชาที่จะลบ'), Y = mkc('วิชาที่อยู่ต่อ');
const cd = id => post('courseRoom', { token: t.token, courseId: id }).course.joinCode;
[X, Y].forEach(id => [a, b].forEach((u, i) => post('join', { token: u.token, code: cd(id), studentId: '9800' + i, name: 'ด' + i, classRoom: 'ม.2/1', number: String(i + 1) })));
const mk = id => {
  const unit = post('saveUnit', { token: t.token, courseId: id, title: 'u', published: true }).unitId;
  const w = post('saveWork', { token: t.token, courseId: id, title: 'งาน', maxScore: 10, mode: 'submit', published: true, blocks: [{ type: 'essay', text: 'ตอบ' }] }).workId;
  post('saveItem', { token: t.token, courseId: id, unitId: unit, kind: 'work', refId: w, required: true });
  return w;
};
const wx = mk(X), wy = mk(Y);
const sub = (u, id, w) => { ctx.db_reset_(); return post('submit', { token: u.token, courseId: id, workId: w, answers: { [ctx.work_blocks_(ctx.work_list_(id).find(x => x.workId === w))[0].id]: 'ok' } }); };
check(sub(a, X, wx).ok && sub(b, X, wx).ok && sub(a, Y, wy).ok && sub(b, Y, wy).ok, 'ส่งงานในสองวิชา');
const count = n => { ctx.db_reset_(); return ctx.db_rows_(n).length; };
// ขอเลื่อนส่งแบบทดสอบ
const iso = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const qz = post('saveWork', { token: t.token, courseId: Y, title: 'ควิซเลื่อน', mode: 'quiz', maxScore: 2, published: true, dueAt: iso(3) + ' 23:00',
  blocks: [{ type: 'tf', text: 'ล้างมือ', points: 2, correct: true }] });
check(qz.ok, 'สร้างแบบทดสอบมีกำหนดส่ง');
post('saveItem', { token: t.token, courseId: Y, unitId: post('content', { token: t.token, courseId: Y }).units[0].unitId, kind: 'work', refId: qz.workId, required: true });
const qext = post('requestExtension', { token: a.token, courseId: Y, workId: qz.workId, newDue: iso(6), reason: 'ไม่มีเน็ต' });
check(qext.ok, 'ขอเลื่อนส่งแบบทดสอบได้');
check(post('decideExtension', { token: t.token, courseId: Y, extId: qext.ext.extId, approve: true }).ok, 'ครูอนุมัติเลื่อนแบบทดสอบ');
check(post('myWorks', { token: a.token, courseId: Y }).works.find(x => x.workId === qz.workId).dueAt === iso(6) + ' 23:59', 'กำหนดแบบทดสอบเลื่อนตามที่อนุมัติ');
// สถานะอีเมล
const ms = post('mailStatus', { token: ow.token });
check(ms.ok && typeof ms.quota === 'number' && typeof ms.queued === 'number' && !post('mailStatus', { token: t.token }).ok, 'ผู้ดูแลดูสถานะอีเมลได้ ครูดูไม่ได้');
// เทมเพลตวิชา
const st = post('copyCourse', { token: t2.token, courseId: 'starter', title: 'วิชาครูใหม่', term: '' });
check(st.ok && st.units === 2 && st.works === 3, 'สร้างวิชาจากตัวอย่างเริ่มต้น');
const stRoom = post('content', { token: t2.token, courseId: st.courseId });
check(stRoom.ok && stRoom.units.length === 2 && stRoom.units.every(u => !u.published) && stRoom.units.reduce((n, u) => n + u.items.length, 0) === 4, 'หน่วยเป็นฉบับร่าง มี 4 รายการ');
const stWorks = post('works', { token: t2.token, courseId: st.courseId });
check(stWorks.works.length === 3 && stWorks.works.some(w => w.mode === 'quiz'), 'มีใบงาน 2 ชิ้นและแบบทดสอบ 1 ชิ้น');
check(!post('setTemplate', { token: t.token, courseId: Y, on: true }).ok, 'ครูตั้งเทมเพลตไม่ได้');
check(post('setTemplate', { token: ow.token, courseId: Y, on: true }).template === true, 'ผู้ดูแลตั้งเทมเพลต');
check(post('copySources', { token: t2.token }).templates.some(c => c.courseId === Y), 'ครูอื่นเห็นในรายการเทมเพลต');
check(post('shareStructure', { token: t.token, courseId: Y, shared: false }).shared === true, 'เจ้าของเลิกแชร์เทมเพลตไม่ได้');
check(post('copyCourse', { token: t2.token, courseId: Y, title: 'จากเทมเพลต', term: '' }).ok, 'ครูอื่นคัดลอกเทมเพลตได้');
check(post('setTemplate', { token: ow.token, courseId: Y, on: false }).template === false && !post('copyCourse', { token: t2.token, courseId: Y, title: 'x' }).ok, 'เลิกเป็นเทมเพลตแล้วคัดลอกไม่ได้');
// รายงานผู้ดูแล
const rep = post('report', { token: ow.token });
const repY = rep.rows.find(r => r.courseId === Y);
check(rep.ok && repY && repY.students === 2 && repY.works === 2 && rep.total.courses >= 1 && !!post('report', { token: t.token }).ok, 'รายงานสรุป: ต่อวิชา');
check(typeof repY.submitPct === 'number' && repY.submitPct <= 100 && rep.total.students >= 2, 'รายงาน: อัตราส่งงานและจำนวนนักเรียน');
const TE = 'dl1@bp-school.ac.th';
const repT = post('report', { token: t.token }), repT2 = post('report', { token: t2.token });
check(repT.ok && repT.rows.length >= 1 && repT.rows.every(r => r.teacherEmail === TE) && repT2.ok && !repT2.rows.some(r => r.courseId === Y), 'รายงานสรุป: ครูเห็นเฉพาะวิชาของตัวเอง');
check(rep.teachers.length >= 1 && post('report', { token: ow.token, teacher: TE }).rows.every(r => r.teacherEmail === TE) && repY.dist && typeof rep.dist === 'object', 'รายงานสรุป: ผู้ดูแลเลือกรายครูได้ และมีการกระจายผล');
const repC = post('reportCourse', { token: t.token, courseId: Y });
check(repC.ok && repC.students.length === 2 && repC.works.length === 2 && repC.units.length >= 1 && repC.course.title && typeof repC.dist === 'object' && repC.hist.length === 10 && repC.extensions && repC.config.scheme.length > 0, 'รายงานรายวิชา: เจ้าของวิชาได้ รายชื่อ งาน หน่วย กราฟ');
check(post('reportCourse', { token: ow.token, courseId: Y }).ok && !post('reportCourse', { token: t2.token, courseId: Y }).ok && !post('reportCourse', { token: ow.token, courseId: 'nope' }).ok, 'รายงานรายวิชา: ผู้ดูแลได้ ครูอื่นดูไม่ได้ วิชาไม่มีแจ้ง');
check(repC.signers.length === 1 && post('saveReportSettings', { token: ow.token, settings: { school: 'โรงเรียนทดสอบ', head: 'นางหัว', deputy: 'นายรอง', director: 'นางผอ' } }).ok && !post('saveReportSettings', { token: t.token, settings: { school: 'x' } }).ok, 'ตั้งค่ารายงาน: เฉพาะผู้ดูแล');
check(post('reportSettings', { token: t.token }).settings.director === 'นางผอ' && post('reportSettings', { token: t.token }).settings.head === 'นางหัว' && post('reportCourse', { token: t.token, courseId: Y }).settings.deputy === 'นายรอง', 'ครูอ่านชื่อผู้บริหารได้');
check(post('saveSigners', { token: t.token, courseId: Y, signers: ['ครูหนึ่ง', 'ครูสอง', 'ครูหนึ่ง'] }).signers.length === 2 && post('reportCourse', { token: t.token, courseId: Y }).signers[1] === 'ครูสอง' && !post('saveSigners', { token: t2.token, courseId: Y, signers: ['x'] }).ok, 'ผู้ลงนามรายวิชา: เพิ่มได้ ตัดซ้ำ ครูอื่นแก้ไม่ได้');
// ข้อความในงาน
const enrA = post('courseRoom', { token: t.token, courseId: Y }).students.find(x => x.email === 'dl-a@bp-school.ac.th').enrollId;
check(!post('askTeacher', { token: a.token, courseId: Y, workId: wy, text: 'ครูครับ' }).ok, 'ครูยังไม่เปิด ส่งข้อความไม่ได้');
check(post('setRoom', { token: t.token, courseId: Y, chat: true }).ok && post('myWorks', { token: a.token, courseId: Y }).works.find(x => x.workId === wy).chat === true, 'ครูเปิดข้อความ นักเรียนเห็นว่าเปิด');
check(!post('askTeacher', { token: a.token, courseId: Y, workId: wy, text: '   ' }).ok, 'ข้อความว่างไม่ได้');
check(!post('askTeacher', { token: login('outsider-m@bp-school.ac.th').token, courseId: Y, workId: wy, text: 'x' }).ok, 'คนนอกห้องส่งไม่ได้');
while (ctx.mail_flush_() > 0) {}
check(post('askTeacher', { token: a.token, courseId: Y, workId: wy, text: 'ข้อ 2 ทำอย่างไรครับ' }).ok, 'นักเรียนถามครู');
check(post('askTeacher', { token: a.token, courseId: Y, workId: wy, text: 'ขอรูปตัวอย่างด้วย' }).ok, 'ถามอีกข้อความ');
ctx.db_reset_();
check(ctx.db_rows_('Outbox').filter(m => m.status === 'queued' && m.kind === 'message').length === 1, 'อีเมลแจ้งครูรวมเป็นฉบับเดียว');
const th0 = post('workMessages', { token: t.token, courseId: Y, workId: wy, enrollId: enrA });
check(th0.ok && th0.messages.length === 2 && th0.messages[0].from === 'student', 'ครูเห็นข้อความ');
check(post('teacherHome', { token: t.token }).msgs.length === 0, 'อ่านแล้วไม่ค้างในหน้าแรกครู');
check(post('askTeacher', { token: a.token, courseId: Y, workId: wy, text: 'ถามใหม่' }).ok && post('teacherHome', { token: t.token }).msgs[0].count === 1, 'ข้อความใหม่ขึ้นหน้าแรกครู');
check(!post('workMessages', { token: t2.token, courseId: Y, workId: wy, enrollId: enrA }).ok && !post('replyStudent', { token: t2.token, courseId: Y, workId: wy, enrollId: enrA, text: 'x' }).ok, 'ครูอื่นอ่านและตอบไม่ได้');
check(post('replyStudent', { token: t.token, courseId: Y, workId: wy, enrollId: enrA, text: 'ดูตัวอย่างในหน่วย 1 นะ' }).ok, 'ครูตอบ');
check(post('myHome', { token: a.token }).reminders.some(r => r.kind === 'reply' && r.workId === wy), 'นักเรียนเห็นเตือนว่าครูตอบ');
check(post('myWorks', { token: a.token, courseId: Y }).works.find(x => x.workId === wy).msgUnread === 1, 'ไฟแสดงข้อความใหม่ในรายการงาน');
const mine1 = post('myMessages', { token: a.token, courseId: Y, workId: wy });
check(mine1.ok && mine1.messages.length === 4 && mine1.messages[3].from === 'teacher', 'นักเรียนอ่านเธรดของตัวเอง');
check(post('myMessages', { token: b.token, courseId: Y, workId: wy }).messages.length === 0, 'นักเรียนอีกคนไม่เห็นเธรดนี้');
check(post('myWorks', { token: a.token, courseId: Y }).works.find(x => x.workId === wy).msgUnread === 0, 'อ่านแล้วไฟดับ');
ctx.db_reset_();
check(ctx.db_rows_('Outbox').some(m => m.kind === 'reply' && String(m.email) === 'dl-a@bp-school.ac.th'), 'อีเมลแจ้งนักเรียนเมื่อครูตอบ');
let sent = 4; while (sent < 20 && post('askTeacher', { token: a.token, courseId: Y, workId: wy, text: 'ซ้ำ ' + sent }).ok) sent++;
check(!post('askTeacher', { token: a.token, courseId: Y, workId: wy, text: 'เกิน' }).ok, 'จำกัดข้อความต่อวัน');
post('setRoom', { token: t.token, courseId: Y, chat: false });
check(!post('askTeacher', { token: b.token, courseId: Y, workId: wy, text: 'x' }).ok, 'ปิดแล้วส่งไม่ได้');
// ลบวิชา
check(!post('deleteCourse', { token: t.token, courseId: X, confirm: 'วิชาที่จะลบ' }).ok, 'ต้องปิดวิชาก่อนลบ');
post('closeCourse', { token: t.token, courseId: X, closed: true });
check(!post('deleteCourse', { token: t.token, courseId: X, confirm: 'ผิด' }).ok, 'ต้องพิมพ์ชื่อวิชายืนยัน');
check(!post('deleteCourse', { token: t2.token, courseId: X, confirm: 'วิชาที่จะลบ' }).ok && !post('deleteCourse', { token: a.token, courseId: X, confirm: 'วิชาที่จะลบ' }).ok, 'ครูอื่นและนักเรียนลบไม่ได้');
const sb = count('Submissions'), eb = count('Enrollments');
const d1 = post('deleteCourse', { token: t.token, courseId: X, confirm: 'วิชาที่จะลบ' });
check(d1.ok && d1.files >= 0, 'ลบวิชา');
check(count('Submissions') === sb - 2 && count('Enrollments') === eb - 2 && !post('courseRoom', { token: t.token, courseId: X }).ok, 'ข้อมูลของวิชาที่ลบหายหมด');
check(post('courseRoom', { token: t.token, courseId: Y }).students.length === 2 && post('myWorks', { token: a.token, courseId: Y }).works.length === 2, 'วิชาอื่นไม่กระทบ');
const evid = post('evidenceFile', { token: t.token, courseId: Y, enrollId: post('courseRoom', { token: t.token, courseId: Y }).students[0].enrollId });
check(evid.ok && evid.works.length === 2 && evid.works[0].sub.status === 'submitted' && evid.works[0].blocks.length === 1 && evid.student.studentId && evid.course.title === 'วิชาที่อยู่ต่อ', 'แฟ้มหลักฐาน: ข้อมูลนักเรียน งาน และคำตอบ');
check(!post('evidenceFile', { token: t2.token, courseId: Y, enrollId: evid.ok ? post('courseRoom', { token: t.token, courseId: Y }).students[0].enrollId : '' }).ok && !post('evidenceFile', { token: a.token, courseId: Y, enrollId: 'x' }).ok, 'แฟ้มหลักฐาน: ครูอื่นและนักเรียนดูไม่ได้');
check(!post('studentData', { token: t.token, email: 'dl-a@bp-school.ac.th' }).ok, 'ครูดูข้อมูลนักเรียนข้ามวิชาไม่ได้ (เฉพาะผู้ดูแล)');
// ลบนักเรียน
const info = post('studentData', { token: ow.token, email: 'DL-A@bp-school.ac.th' });
check(info.ok && info.messages > 3 && info.enrollments.length === 1 && info.submissions === 1, 'สรุปข้อมูลนักเรียนก่อนลบ');
check(!post('studentData', { token: ow.token, email: 'dl1@bp-school.ac.th' }).ok, 'ลบครูจากหน้านี้ไม่ได้');
check(!post('deleteStudent', { token: ow.token, email: 'dl-a@bp-school.ac.th', confirm: 'x' }).ok && !post('deleteStudent', { token: t.token, email: 'dl-a@bp-school.ac.th', confirm: 'dl-a@bp-school.ac.th' }).ok, 'ต้องพิมพ์อีเมลยืนยัน และครูลบไม่ได้');
check(post('deleteStudent', { token: ow.token, email: 'dl-a@bp-school.ac.th', confirm: 'dl-a@bp-school.ac.th' }).ok, 'ลบข้อมูลนักเรียน');
ctx.db_reset_();
check(post('studentData', { token: ow.token, email: 'dl-a@bp-school.ac.th' }).messages === 0 && post('studentData', { token: ow.token, email: 'dl-a@bp-school.ac.th' }).submissions === 0 && post('studentData', { token: ow.token, email: 'dl-b@bp-school.ac.th' }).submissions === 1, 'ข้อมูลคนที่ลบหาย คนอื่นอยู่ครบ');
check(!post('me', { token: a.token }).ok, 'เซสชันของคนที่ลบหมดอายุ');
}
// ---------- สำรองชีตและล้าง session ----------
{
check(triggers.length === 2 && triggers.indexOf('dailyKhunKhit') >= 0 && triggers.indexOf('mailKhunKhit') >= 0, 'ตั้งตัวตั้งเวลาอย่างละครั้ง');
const today = ctx.plan_today_();
check(copies.filter(f => f.name.endsWith(today)).length === 1 && copies.filter(f => f.name.includes('รายเดือน')).length === 1, 'สำรองรายวันและรายเดือนไม่ซ้ำ');
for (let i = 1; i <= 20; i++) copies.push({ name: 'KhunKhit-DB สำรอง 2020-01-' + String(i).padStart(2, '0'), trashed: false });
for (let i = 1; i <= 9; i++) copies.push({ name: 'KhunKhit-DB รายเดือน 2020-0' + i, trashed: false });
copies.push({ name: 'ไฟล์อื่น', trashed: false });
ctx.dailyKhunKhit();
const alive = p => copies.filter(f => !f.trashed && f.name.startsWith(p)).map(f => f.name);
check(alive('KhunKhit-DB สำรอง').length === 14 && alive('KhunKhit-DB สำรอง').some(x => x.endsWith(today)), 'เก็บรายวัน 14 ชุดล่าสุด');
check(alive('KhunKhit-DB รายเดือน').length === 6 && alive('ไฟล์อื่น').length === 1, 'เก็บรายเดือน 6 ชุด ไฟล์อื่นไม่แตะ');
const keep = login('keep@bp-school.ac.th'), gone = login('gone@bp-school.ac.th');
post('logout', { token: gone.token });
const before = sheets.Sessions.data.length;
ctx.dailyKhunKhit();
check(sheets.Sessions.data.length < before && post('me', { token: keep.token }).ok, 'ล้าง session ที่ออกแล้ว ของที่ใช้อยู่ยังอยู่');
check(!sheets.Sessions.data.slice(1).some(r => r[6]), 'ไม่เหลือแถวที่ยกเลิก');
}
// ---------- สอบก่อนเรียน: งานที่ไม่นับคะแนน ----------
{
const ow = login('owner@gmail.com', { hd: undefined });
post('inviteTeacher', { token: ow.token, email: 'pre1@bp-school.ac.th', name: 'ครูสอบก่อน' });
const t = login('pre1@bp-school.ac.th');
const C = post('createCourse', { token: t.token, title: 'สอบก่อนเรียน' }).courseId;
post('setRoom', { token: t.token, courseId: C, approval: 'auto' });
const cc = post('courseRoom', { token: t.token, courseId: C }).course.joinCode;
const a = login('pre-a@bp-school.ac.th');
post('join', { token: a.token, code: cc, studentId: '95917', name: 'นักเรียนก', classRoom: 'ม.2/1', number: '1' });
const T = (x, y = {}) => post(x, { token: t.token, courseId: C, ...y });
const unit = T('saveUnit', { title: 'หน่วย', published: true }).unitId;
const qz = { type: 'mcq', text: 'ข้อหนึ่ง', options: ['ก', 'ข'], correct: 0, points: 5 };
const real = T('saveWork', { title: 'งานจริง', maxScore: 10, mode: 'manual', published: true }).workId;
const pre = T('saveWork', { title: 'สอบก่อนเรียน', mode: 'quiz', published: true, counted: false, blocks: [qz, { ...qz, text: 'ข้อสอง' }], settings: { leave: 'none', shuffle: false } });
check(pre.ok, 'สร้างแบบทดสอบไม่นับคะแนน ' + JSON.stringify(pre));
const preId = pre.workId;
T('saveItem', { unitId: unit, kind: 'work', refId: preId, required: true });
T('saveItem', { unitId: unit, kind: 'work', refId: real, required: false });
check(T('works').works.find(w => w.workId === preId).counted === false, 'งานไม่นับคะแนนส่งสถานะกลับ');
check(T('works').works.find(w => w.workId === real).counted === true, 'งานเดิมยังนับคะแนน');
const en = T('workDetail', { workId: real }).students[0].enrollId;
const base = { categories: [], mins: [80, 75, 70, 65, 60, 55, 50], passMin: 50, type: 'grade' };
T('saveGradeConfig', { config: { ...base, showGrade: true, criteria: { submitPct: 100, scorePct: 50, requireAll: true } } });
// นักเรียนทำสอบก่อนเรียน ได้เต็ม
const st = post('quizStart', { token: a.token, courseId: C, workId: preId });
check(st.ok, 'เริ่มทำ ' + JSON.stringify(st));
ctx.db_reset_();
const ans = {}; ctx.work_blocks_(ctx.work_list_(C).find(w => w.workId === preId)).forEach(b => { ans[b.id] = 0; });
const fin = post('quizSubmit', { token: a.token, courseId: C, workId: preId, answers: ans });
check(fin.ok, 'ส่งแบบทดสอบ ' + JSON.stringify(fin));
let bk = T('gradeBook', { final: true });
check(bk.rows[0].total === 0 && bk.required === 0, 'คะแนนสอบก่อนเรียนไม่เข้ารวม และไม่เป็นงานบังคับของเกณฑ์');
check(T('grade', { workId: real, rows: [{ enrollId: en, score: 4 }] }).ok, 'ให้คะแนนงานจริง');
bk = T('gradeBook', { final: true });
check(bk.rows[0].total === 40, 'รวมเฉพาะงานที่นับคะแนน (40 ไม่ใช่ 60) ได้ ' + bk.rows[0].total);
const crit = bk.rows[0].criteria.checks;
check(crit.find(c => c.key === 'submit').have === 0 || crit.find(c => c.key === 'submit').need === 100, 'เกณฑ์ส่งงานดูจากงานที่นับคะแนน');
const mine = post('myWorks', { token: a.token, courseId: C });
check(mine.earned === 4 && mine.max === 10, 'ยอดรวมของนักเรียนไม่รวมสอบก่อนเรียน');
const pw = mine.works.find(w => w.workId === preId);
check(pw.counted === false && pw.sub.status === 'graded', 'นักเรียนเห็นผลรายชิ้นและป้ายไม่นับคะแนน');
const rep = post('reportCourse', { token: t.token, courseId: C });
check(rep.ok && rep.works.find(w => w.title === 'สอบก่อนเรียน').counted === false, 'รายงานระบุว่าไม่นับคะแนน');
const det = T('workDetail', { workId: preId });
check(det.analysis && det.analysis.length === 2 && det.analysis[0].correctPct === 100 && det.analysis[0].n === 1, 'สรุปรายข้อสำหรับครู');
// สลับสถานะ
check(T('saveWork', { workId: real, title: 'งานจริง', maxScore: 10, mode: 'manual', published: true, counted: false }).ok, 'ปิดนับคะแนนทีหลังได้');
check(T('gradeBook', { final: true }).rows[0].total === null, 'ปิดแล้วหลุดจากคะแนนรวมทันที');
T('saveWork', { workId: real, title: 'งานจริง', maxScore: 10, mode: 'manual', published: true, counted: true });
T('announceResult', { announce: true });
check(!T('saveWork', { workId: real, title: 'งานจริง', maxScore: 10, mode: 'manual', published: true, counted: false }).ok, 'ประกาศผลแล้วสลับนับ/ไม่นับไม่ได้');
T('announceResult', { announce: false });
}
console.log('ทั้งหมด ' + n + ' ข้อ');
