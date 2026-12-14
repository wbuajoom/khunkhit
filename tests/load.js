// นับจำนวนครั้งที่อ่านชีต/เปิดสเปรดชีต/เข้าคิว ต่อหนึ่งคำสั่ง ในห้องจำลอง 40 คน (node tests/load.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
let src = fs.readFileSync(path.join(__dirname, 'backend.test.js'), 'utf8').split('ctx.setupKhunKhit();')[0];
src = src.replace('getValues: () =>', 'getValues: () => (stat.reads++,').replace(',\n      setValues', '),\n      setValues')
  .replace('openById: () => ss', 'openById: () => (stat.opens++, ss)').replace('if (ctx.lockFail)', 'stat.locks++; if (ctx.lockFail)');
src = 'const stat = { reads: 0, opens: 0, locks: 0 };\n' + src + `
ctx.setupKhunKhit();
const admin = login('owner@gmail.com', { hd: undefined });
post('inviteTeacher', { token: admin.token, email: 't@bp-school.ac.th' });
const t = login('t@bp-school.ac.th');
const T = (a, b) => post(a, { token: t.token, courseId: cid, ...b });
const cid = post('createCourse', { token: t.token, title: 'x' }).courseId;
const code = T('courseRoom').course.joinCode;
T('setRoom', { approval: 'auto' });
const unit = T('saveUnit', { title: 'u', published: true }).unitId;
T('saveItem', { unitId: unit, kind: 'note', title: 'n', note: 'n', required: true });
T('saveItem', { unitId: unit, kind: 'work', work: { title: 'w', maxScore: 10 } });
const kids = [];
for (let i = 0; i < 40; i++) {
  const u = login('k' + i + '@bp-school.ac.th');
  post('join', { token: u.token, code: code, studentId: String(10000 + i), name: 'n', classRoom: 'ม.2', number: String(i + 1) });
  kids.push(u);
}
const k = kids[39], K = (a, b) => post(a, { token: k.token, courseId: cid, ...b });
const work = T('works').works[0].workId;
const item = K('myPath').units[0].items[0].itemId;
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64');
const measure = (label, fn) => { stat.reads = stat.opens = stat.locks = 0; const r = fn(); if (!r.ok) throw new Error(label + ': ' + r.error); console.log(label.padEnd(12), 'อ่านชีต', stat.reads, 'เปิดสเปรดชีต', stat.opens, 'เข้าคิว', stat.locks); };
measure('me', () => K('me'));
measure('login', () => login('k0@bp-school.ac.th'));
measure('myCourses', () => K('myCourses'));
measure('myPath', () => K('myPath'));
measure('myWorks', () => K('myWorks'));
measure('mark', () => K('mark', { itemId: item, done: true }));
measure('submit', () => K('submit', { workId: work, photos: [jpg] }));
measure('gradeBook', () => T('gradeBook'));
`;
const m = new module.constructor(__filename, module); m.paths = module.paths; m._compile(src, path.join(__dirname, '_load.js'));
