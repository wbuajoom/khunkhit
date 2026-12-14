// จำลองบริการของ Apps Script ในหน่วยความจำ แล้วเรียก doPost จริง
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path'), assert = require('assert');
const sheets = {}, props = {}, cache = {}, tokens = {};
let owner = 'owner@gmail.com';
const sheet = () => {
  const d = [];
  return {
    getLastRow: () => d.length,
    setFrozenRows() {},
    appendRow: r => d.push(r.slice()),
    getRange: (row, col, n = 1, m = 1) => ({
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => (d[row - 1 + i] || [])[col - 1 + j] ?? '')),
      setValues: v => v.forEach((r, i) => { d[row - 1 + i] = d[row - 1 + i] || []; r.forEach((x, j) => { d[row - 1 + i][col - 1 + j] = x; }); })
    }),
    data: d
  };
};
const ss = { getSheetByName: n => sheets[n], insertSheet: n => (sheets[n] = sheet()), getId: () => 'SS1', getUrl: () => 'url' };
const ctx = {
  console: { log() {}, error() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], setProperty: (k, v) => { props[k] = v; } }) },
  SpreadsheetApp: { openById: () => ss, create: () => ss },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => owner }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) },
  Utilities: {
    getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, Charset: {},
    computeDigest: (a, s) => [...crypto.createHash('sha256').update(s).digest()].map(b => (b > 127 ? b - 256 : b))
  },
  UrlFetchApp: { fetch: u => ({ getContentText: () => JSON.stringify(tokens[decodeURIComponent(u.split('id_token=')[1])] || { error: 'bad' }) }) }
};
vm.createContext(ctx);
const dir = path.join(__dirname, '..', 'gas');
vm.runInContext(['Config', 'Db', 'Auth', 'Admin', 'Code'].map(f => fs.readFileSync(path.join(dir, f + '.gs'), 'utf8')).join('\n'), ctx);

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
console.log('ผ่าน ' + n + ' ข้อ');
