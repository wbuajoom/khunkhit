// ผู้ดูแลจัดการครู — ทุกฟังก์ชันถูกเรียกหลังตรวจ isAdmin ใน Code.gs แล้ว

function admin_listTeachers_() {
  return {
    ok: true,
    teachers: db_rows_('Members').map(m => ({
      memberId: m.memberId, email: m.email, name: m.name, role: m.role,
      active: String(m.active).toLowerCase() !== 'false'
    }))
  };
}

function admin_inviteTeacher_(body, user) {
  const email = String(body.email || '').trim().toLowerCase();
  if (email.length > 120 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(email) || !auth_domainOk_(email.split('@')[1])) {
    return { ok: false, error: 'ใส่อีเมลโรงเรียน @' + ALLOWED_DOMAINS[0] };
  }
  const name = String(body.name || '').trim().slice(0, 120);
  return db_lock_(() => {
    const now = Date.now();
    const row = db_rows_('Members').find(m => String(m.email).toLowerCase() === email);
    if (row) {
      row.active = true; row.name = name || row.name; row.updatedAt = now;
      db_update_('Members', row._row, row);
      CacheService.getScriptCache().remove('members');
    } else {
      db_insert_('Members', {
        memberId: admin_id_('mem'), email: email, name: name, role: 'teacher',
        active: true, invitedBy: user.email, createdAt: now, updatedAt: now
      });
      CacheService.getScriptCache().remove('members');
    }
    return { ok: true };
  });
}

function admin_setTeacherActive_(body, user) {
  return db_lock_(() => {
    const row = db_rows_('Members').find(m => m.memberId === body.memberId);
    if (!row) return { ok: false, error: 'ไม่พบครูคนนี้' };
    if (String(row.email).toLowerCase() === user.email) return { ok: false, error: 'ปิดสิทธิ์ตัวเองไม่ได้' };
    row.active = body.active === true; row.updatedAt = Date.now();
    db_update_('Members', row._row, row);
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('members');
    return { ok: true };
  });
}

function admin_id_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
}
