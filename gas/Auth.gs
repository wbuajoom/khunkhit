// เข้าสู่ระบบด้วย Google ครั้งเดียว แล้วใช้ session token (kt_) ของคุณคิดเอง
// ชีต Sessions เก็บเฉพาะ hash ของโทเค็น

function auth_login_(body) {
  const info = auth_google_(body && body.idToken);
  if (!info) return { ok: false, error: 'เข้าสู่ระบบ Google ไม่สำเร็จ กรุณาลองใหม่' };
  const email = String(info.email).toLowerCase();
  const member = auth_member_(email);
  // ครู/ผู้ดูแลที่อยู่ในชีต Members เข้าได้ ; นอกนั้นต้องเป็นบัญชีโรงเรียน (ตรวจทั้งอีเมลและ hd)
  if (!member && !(auth_domainOk_(email.split('@')[1]) && auth_domainOk_(info.hd))) {
    return { ok: false, error: 'ใช้ได้เฉพาะอีเมลโรงเรียน @' + ALLOWED_DOMAINS[0] };
  }
  const token = 'kt_' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const now = Date.now();
  const name = String(info.name || email).slice(0, 120);
  // appendRow เพิ่มแถวได้โดยไม่ชนกัน จึงไม่ต้องเข้าคิว (ทั้งห้องล็อกอินพร้อมกันได้)
  db_insert_('Sessions', {
    sessionHash: auth_hash_(token), email: email, name: name,
    createdAt: now, lastUsedAt: now, expiresAt: now + SESSION_MAX_DAYS * DAY_MS, revokedAt: ''
  });
  return { ok: true, token: token, user: auth_user_(email, name) };
}

// คืน {email,name,isTeacher,isAdmin} หรือ null ; สิทธิ์ครูอ่านจากชีตทุกครั้ง ปิดสิทธิ์แล้วมีผลทันที
function auth_verify_(token) {
  token = String(token || '');
  if (token.indexOf('kt_') !== 0 || token.length > 100) return null;
  const hash = auth_hash_(token);
  const cache = CacheService.getScriptCache();
  const hit = cache.get('s:' + hash);
  let s = hit ? JSON.parse(hit) : null;
  if (!s) {
    const row = db_rows_('Sessions').find(r => r.sessionHash === hash);
    const now = Date.now();
    if (!row || row.revokedAt) return null;
    if (!(Number(row.expiresAt) > now)) return null;
    if (!(Number(row.lastUsedAt) + SESSION_IDLE_DAYS * DAY_MS > now)) return null;
    if (now - Number(row.lastUsedAt) > 3600000) {
      db_lock_(() => {
        const cur = db_rows_('Sessions').find(r => r.sessionHash === hash);
        if (cur && !cur.revokedAt) { cur.lastUsedAt = now; db_update_('Sessions', cur._row, cur); }
      });
    }
    s = { email: String(row.email), name: String(row.name), exp: Number(row.expiresAt) };
    cache.put('s:' + hash, JSON.stringify(s), SESSION_CACHE_SEC);
  }
  if (!(s.exp > Date.now())) return null;
  return auth_user_(s.email, s.name);
}

function auth_logout_(token) {
  const hash = auth_hash_(String(token || ''));
  db_lock_(() => {
    const row = db_rows_('Sessions').find(r => r.sessionHash === hash);
    if (row && !row.revokedAt) { row.revokedAt = Date.now(); db_update_('Sessions', row._row, row); }
  });
  CacheService.getScriptCache().remove('s:' + hash);
  return { ok: true };
}

function auth_user_(email, name) {
  const m = auth_member_(email);
  return {
    email: email,
    name: (m && m.name) || name,
    isTeacher: !!m,
    isAdmin: !!m && m.role === 'admin'
  };
}

function auth_member_(email) {
  const want = String(email).toLowerCase();
  const m = auth_members_().find(r => String(r.email).toLowerCase() === want);
  if (!m || String(m.active).toLowerCase() === 'false') return null;
  return m;
}

// รายชื่อครูถูกใช้ทุกคำขอ จึงพักไว้ในแคช ; เชิญ/ปิดสิทธิ์จากหน้าเว็บล้างแคชทันที (แก้ในชีตเองมีผลใน 5 นาที)
function auth_members_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('members');
  if (hit) return JSON.parse(hit);
  const rows = db_rows_('Members').map(m => ({ email: m.email, name: m.name, role: m.role, active: m.active }));
  cache.put('members', JSON.stringify(rows), 300);
  return rows;
}

function auth_domainOk_(domain) {
  return ALLOWED_DOMAINS.indexOf(String(domain || '').toLowerCase()) >= 0;
}

function auth_hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function auth_google_(idToken) {
  if (!idToken) return null;
  try {
    const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
      { muteHttpExceptions: true });
    const info = JSON.parse(res.getContentText());
    if (info.error || info.error_description || !info.email) return null;
    if (info.aud !== GOOGLE_CLIENT_ID) return null;
    if (String(info.email_verified) !== 'true') return null;
    if (!info.exp || Number(info.exp) * 1000 < Date.now()) return null;
    return info;
  } catch (e) {
    console.error('auth_google_: ' + e.message);
    return null;
  }
}
