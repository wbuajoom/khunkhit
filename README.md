# คุณคิด (KhunKhit)

**Think Anywhere, Learn Anytime.** ระบบเรียนออนไลน์ แยกจากคุณคาบ (หลังบ้าน ชีต และบัญชีของตัวเอง)

## โครงสร้าง
- `index.html`, `student.html`, `teacher.html`, `assets/` : หน้าเว็บ (GitHub Pages)
- `gas/` : หลังบ้าน Google Apps Script
- `tests/` : ทดสอบหลังบ้าน `node tests/backend.test.js`

## ติดตั้งครั้งแรก
1. เปิด https://script.google.com แล้วกด **โปรเจกต์ใหม่** ตั้งชื่อ `KhunKhit`
2. สร้างไฟล์ `Config`, `Db`, `Auth`, `Admin`, `Course`, `Content`, `Work`, `Quiz`, `Worksheet`, `News`, `Grade`, `Result`, `Copy`, `Delete`, `Evidence`, `Messages`, `Report`, `Mail`, `Info`, `Progress`, `Plan`, `Term`, `Backup`, `Home`, `Extend`, `Code` แล้ววางโค้ดจากโฟลเดอร์ `gas/` ให้ตรงชื่อ
3. เลือกฟังก์ชัน `setupKhunKhit` แล้วกด **Run** อนุญาตสิทธิ์ ระบบจะสร้างชีต `KhunKhit-DB` และตั้งบัญชีของคุณเป็นผู้ดูแล
4. **Deploy > New deployment > Web app** ตั้ง Execute as = **Me**, Who has access = **Anyone** แล้วคัดลอก URL ที่ลงท้าย `/exec`
5. ใส่ URL ใน `assets/config.js` ช่อง `API_URL`
6. ที่ GitHub: **Settings > Pages > Deploy from a branch > main / (root)**
7. เปิด https://wbuajoom.github.io/khunkhit/ แล้วเข้า "ครู" ด้วยบัญชีเดียวกับข้อ 3

การล็อกอินใช้ OAuth Client ID เดียวกับคุณคาบ (โดเมน `wbuajoom.github.io` เหมือนกัน) จึงไม่ต้องตั้งค่าใน Google Cloud เพิ่ม

## แก้หลังบ้านครั้งต่อไป
วางโค้ดใหม่ (ถ้าแก้ `Config` หรือ `Backup` ให้รัน `setupKhunKhit` อีกครั้ง) แล้ว **Deploy > Manage deployments > แก้ไข > New version** (URL เดิม)

## กติกา
- ห้ามใส่รหัสชีตหรือรหัสลับในโค้ด (เก็บใน Script Properties)
- ตรวจสิทธิ์ที่หลังบ้านทุกคำสั่ง
- ไม่ใช้ `alert()`, `input[type=date]`, emoji ; รอข้อมูลใช้ skeleton
