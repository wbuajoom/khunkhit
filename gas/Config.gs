// คุณคิด — ค่าคงที่ของระบบ (ไม่มีรหัสลับ: รหัสชีตเก็บใน Script Properties)
const APP_NAME = 'คุณคิด';
const ALLOWED_DOMAINS = ['bp-school.ac.th'];
const GOOGLE_CLIENT_ID = '275550795528-l1ea3np27p8qfm0ls7mdc1tba2mct0dt.apps.googleusercontent.com';
const SESSION_IDLE_DAYS = 7;
const SESSION_MAX_DAYS = 30;
const SESSION_CACHE_SEC = 1800;
const DAY_MS = 86400000;
const APP_URL = 'https://wbuajoom.github.io/khunkhit/student.html';

const SCHEMA = {
  Members: ['memberId', 'email', 'name', 'role', 'active', 'invitedBy', 'createdAt', 'updatedAt'],
  Sessions: ['sessionHash', 'email', 'name', 'createdAt', 'lastUsedAt', 'expiresAt', 'revokedAt'],
  Courses: ['courseId', 'ownerEmail', 'teacherName', 'title', 'code', 'term', 'rooms', 'description', 'color', 'joinCode', 'open', 'approval', 'createdAt', 'updatedAt', 'sequential', 'gradeConfig', 'info', 'closedAt', 'shared', 'chat', 'signers'],
  Settings: ['key', 'value'],
  Messages: ['msgId', 'courseId', 'workId', 'studentEmail', 'from', 'text', 'createdAt', 'readAt'],
  Outbox: ['mailId', 'email', 'kind', 'subject', 'body', 'status', 'tries', 'createdAt', 'sentAt'],
  Extensions: ['extId', 'courseId', 'workId', 'email', 'newDue', 'reason', 'status', 'decidedBy', 'createdAt', 'decidedAt'],
  Terms: ['termKey', 'regStart', 'regEnd', 'updatedBy', 'updatedAt', 'start', 'end', 'hidden'],
  Units: ['unitId', 'courseId', 'order', 'title', 'published', 'createdAt', 'updatedAt', 'weeks', 'hours'],
  Items: ['itemId', 'unitId', 'courseId', 'order', 'kind', 'title', 'url', 'note', 'liveAt', 'required', 'createdAt', 'updatedAt', 'refId'],
  Progress: ['email', 'courseId', 'itemId', 'done', 'openedAt', 'doneAt'],
  Enrollments: ['enrollId', 'courseId', 'email', 'studentId', 'name', 'classRoom', 'number', 'status', 'createdAt', 'updatedAt', 'decidedBy', 'override', 'startDate', 'endDate', 'pauseStart', 'pauseEnd'],
  Works: ['workId', 'courseId', 'title', 'detail', 'maxScore', 'dueAt', 'categoryId', 'mode', 'published', 'createdAt', 'updatedAt', 'blocks', 'settings', 'graded'],
  Submissions: ['subId', 'workId', 'courseId', 'email', 'status', 'note', 'photos', 'score', 'feedback', 'isLate', 'submittedAt', 'gradedAt', 'updatedAt', 'answers', 'detail'],
  Announcements: ['annId', 'scope', 'courseId', 'target', 'title', 'body', 'status', 'authorEmail', 'authorName', 'note', 'decidedBy', 'createdAt', 'updatedAt']
};
