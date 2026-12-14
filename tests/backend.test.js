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
    getRange: (row, col, n = 1, m = 1) => ({
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => unq((d[row - 1 + i] || [])[col - 1 + j] ?? ''))),
      setValues: v => v.forEach((r, i) => { d[row - 1 + i] = d[row - 1 + i] || []; r.forEach((x, j) => { d[row - 1 + i][col - 1 + j] = x; }); })
    }),
    data: d
  };
};
const ss = { getSheetByName: n => sheets[n], insertSheet: n => (sheets[n] = sheet()), getId: () => 'SS1', getUrl: () => 'url' };
const files = {};
const ctx = {
  DriveApp: {
    createFolder: () => ({ getId: () => 'FOLDER' }),
    getFolderById: () => ({ createFile: b => { const id = 'f' + Object.keys(files).length; files[id] = { bytes: b.bytes, trashed: false }; return { getId: () => id }; } }),
    getFileById: id => ({ setTrashed: v => { files[id].trashed = v; }, getBlob: () => ({ getBytes: () => files[id].bytes }) })
  },
  console: { log() {}, error() {} },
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
vm.runInContext(['Config', 'Db', 'Auth', 'Admin', 'Course', 'Content', 'Work', 'Grade', 'Progress', 'Plan', 'Code'].map(f => fs.readFileSync(path.join(dir, f + '.gs'), 'utf8')).join('\n'), ctx);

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
check(!S('mark', { itemId: i2, done: true }).ok, 'ติ๊กของหน่วยล็อกไม่ได้');
check(S('mark', { itemId: i1 }).ok && S('myPath').units[0].items[0].opened && !S('myPath').units[0].items[0].done, 'บันทึกว่าเปิดดู');
check(S('mark', { itemId: i1, done: true }).ok, 'ติ๊กเรียนแล้ว');
p = S('myPath');
check(!p.units[1].locked && p.percent === 50 && p.units[0].complete, 'ปลดล็อกและคิดร้อยละ');
S('mark', { itemId: i1, done: false });
check(S('myPath').units[1].locked, 'เลิกติ๊กแล้วล็อกกลับ');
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
PK(0, 'mark', { itemId: note.itemId, done: true });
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
