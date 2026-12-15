// ไอคอนหน้าเมนูและหัวข้อ ให้จำง่าย
// รูปจากชุด Lucide (https://lucide.dev) สัญญาอนุญาต ISC
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var ICONS = {"menu":[["path",{"d":"M4 5h16"}],["path",{"d":"M4 12h16"}],["path",{"d":"M4 19h16"}]],"layout-dashboard":[["rect",{"width":"7","height":"9","x":"3","y":"3","rx":"1"}],["rect",{"width":"7","height":"5","x":"14","y":"3","rx":"1"}],["rect",{"width":"7","height":"9","x":"14","y":"12","rx":"1"}],["rect",{"width":"7","height":"5","x":"3","y":"16","rx":"1"}]],"megaphone":[["path",{"d":"M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"}],["path",{"d":"M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"}],["path",{"d":"M8 6v8"}]],"users":[["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["path",{"d":"M16 3.128a4 4 0 0 1 0 7.744"}],["path",{"d":"M22 21v-2a4 4 0 0 0-3-3.87"}],["circle",{"cx":"9","cy":"7","r":"4"}]],"book-open-text":[["path",{"d":"M12 5v16"}],["path",{"d":"M16 13h2"}],["path",{"d":"M16 9h2"}],["path",{"d":"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"}],["path",{"d":"M6 13h2"}],["path",{"d":"M6 9h2"}]],"list-tree":[["path",{"d":"M8 5h13"}],["path",{"d":"M13 12h8"}],["path",{"d":"M13 19h8"}],["path",{"d":"M3 10a2 2 0 0 0 2 2h3"}],["path",{"d":"M3 5v12a2 2 0 0 0 2 2h3"}]],"file-pen-line":[["path",{"d":"M14.364 13.634a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506l4.013-4.009a1 1 0 0 0-3.004-3.004z"}],["path",{"d":"M14.487 7.858A1 1 0 0 1 14 7V2"}],["path",{"d":"M20 19.645V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l2.516 2.516"}],["path",{"d":"M8 18h1"}]],"chart-column":[["path",{"d":"M3 3v16a2 2 0 0 0 2 2h16"}],["path",{"d":"M18 17V9"}],["path",{"d":"M13 17V5"}],["path",{"d":"M8 17v-3"}]],"house":[["path",{"d":"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"}],["path",{"d":"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"}]],"user-plus":[["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}],["line",{"x1":"19","x2":"19","y1":"8","y2":"14"}],["line",{"x1":"22","x2":"16","y1":"11","y2":"11"}]],"clipboard-list":[["rect",{"width":"8","height":"4","x":"8","y":"2","rx":"1","ry":"1"}],["path",{"d":"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"}],["path",{"d":"M12 11h4"}],["path",{"d":"M12 16h4"}],["path",{"d":"M8 11h.01"}],["path",{"d":"M8 16h.01"}]],"user-cog":[["path",{"d":"M10 15H6a4 4 0 0 0-4 4v2"}],["path",{"d":"m14.305 16.53.923-.382"}],["path",{"d":"m15.228 13.852-.923-.383"}],["path",{"d":"m16.852 12.228-.383-.923"}],["path",{"d":"m16.852 17.772-.383.924"}],["path",{"d":"m19.148 12.228.383-.923"}],["path",{"d":"m19.53 18.696-.382-.924"}],["path",{"d":"m20.772 13.852.924-.383"}],["path",{"d":"m20.772 16.148.924.383"}],["circle",{"cx":"18","cy":"15","r":"3"}],["circle",{"cx":"9","cy":"7","r":"4"}]],"circle-plus":[["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M8 12h8"}],["path",{"d":"M12 8v8"}]],"log-out":[["path",{"d":"m16 17 5-5-5-5"}],["path",{"d":"M21 12H9"}],["path",{"d":"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"}]],"clock-alert":[["path",{"d":"M12 6v6l4 2"}],["path",{"d":"M20 12v5"}],["path",{"d":"M20 21h.01"}],["path",{"d":"M21.25 8.2A10 10 0 1 0 16 21.16"}]],"hourglass":[["path",{"d":"M5 22h14"}],["path",{"d":"M5 2h14"}],["path",{"d":"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"}],["path",{"d":"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"}]],"user-check":[["path",{"d":"m16 11 2 2 4-4"}],["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}]],"circle-play":[["path",{"d":"M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z"}],["circle",{"cx":"12","cy":"12","r":"10"}]],"file-text":[["path",{"d":"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"}],["path",{"d":"M14 2v5a1 1 0 0 0 1 1h5"}],["path",{"d":"M10 9H8"}],["path",{"d":"M16 13H8"}],["path",{"d":"M16 17H8"}]],"link":[["path",{"d":"m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"}],["path",{"d":"m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"}],["path",{"d":"m9 15 6-6"}]],"video":[["path",{"d":"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"}],["rect",{"x":"2","y":"6","width":"14","height":"12","rx":"2"}]],"message-square":[["path",{"d":"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"}]],"clipboard-pen":[["path",{"d":"M16 4h2a2 2 0 0 1 2 2v2"}],["path",{"d":"M21.34 15.664a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"}],["path",{"d":"M8 22H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"}],["rect",{"x":"8","y":"2","width":"8","height":"4","rx":"1"}]],"list-checks":[["path",{"d":"M13 5h8"}],["path",{"d":"M13 12h8"}],["path",{"d":"M13 19h8"}],["path",{"d":"m3 17 2 2 4-4"}],["path",{"d":"m3 7 2 2 4-4"}]],"book-open":[["path",{"d":"M12 5v16"}],["path",{"d":"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"}]],"target":[["circle",{"cx":"12","cy":"12","r":"10"}],["circle",{"cx":"12","cy":"12","r":"6"}],["circle",{"cx":"12","cy":"12","r":"2"}]],"chart-pie":[["path",{"d":"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"}],["path",{"d":"M21.21 15.89A10 10 0 1 1 8 2.83"}]],"package":[["path",{"d":"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"}],["path",{"d":"M12 22V12"}],["polyline",{"points":"3.29 7 12 12 20.71 7"}],["path",{"d":"m7.5 4.27 9 5.15"}]],"message-circle":[["path",{"d":"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"}]],"calendar-days":[["path",{"d":"M8 2v3"}],["path",{"d":"M16 2v3"}],["rect",{"x":"3","y":"3","width":"18","height":"18","rx":"2"}],["path",{"d":"M3 9h18"}],["path",{"d":"M8 13h.01"}],["path",{"d":"M12 13h.01"}],["path",{"d":"M16 13h.01"}],["path",{"d":"M8 17h.01"}],["path",{"d":"M12 17h.01"}],["path",{"d":"M16 17h.01"}]],"triangle-alert":[["path",{"d":"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"}],["path",{"d":"M12 9v4"}],["path",{"d":"M12 17h.01"}]],"trending-up":[["path",{"d":"M16 7h6v6"}],["path",{"d":"m22 7-8.5 8.5-5-5L2 17"}]],"info":[["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M12 16v-4"}],["path",{"d":"M12 8h.01"}]],"door-open":[["path",{"d":"M10 21H2"}],["path",{"d":"M10 3H7a2 2 0 0 0-2 2v16"}],["path",{"d":"M14 12h.01"}],["path",{"d":"M19 21V5a2 2 0 0 0-1.675-1.974l-6.163-1.013A1 1 0 0 0 10 3v18a1 1 0 0 0 1.124.992z"}],["path",{"d":"M22 21h-3"}]],"shapes":[["path",{"d":"M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z"}],["rect",{"x":"3","y":"14","width":"7","height":"7","rx":"1"}],["circle",{"cx":"17.5","cy":"17.5","r":"3.5"}]],"inbox":[["polyline",{"points":"22 12 16 12 14 15 10 15 8 12 2 12"}],["path",{"d":"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"}]],"table-2":[["path",{"d":"M3 9h18"}],["path",{"d":"M9 3v18"}],["rect",{"x":"3","y":"3","width":"18","height":"18","rx":"2"}]]};

  khit.icon = function (name) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'ic');
    ICONS[name].forEach(function (x) {
      var n = document.createElementNS(NS, x[0]);
      Object.keys(x[1]).forEach(function (k) { n.setAttribute(k, x[1][k]); });
      svg.append(n);
    });
    return svg;
  };
  khit.kindIcon = function (it) {
    return khit.icon(it.kind === 'work' && it.mode === 'quiz' ? 'list-checks'
      : { video: 'circle-play', reading: 'file-text', link: 'link', live: 'video', note: 'message-square', work: 'clipboard-pen' }[it.kind]);
  };

  // ข้อความบนเมนู ปุ่ม หัวข้อ และการ์ดสถิติ -> ไอคอน (เทียบข้อความตรงตัว หรือขึ้นต้นตาม *)
  var NAMES = {
    'ภาพรวม': 'layout-dashboard', 'ประกาศ': 'megaphone', 'จัดการห้องเรียน': 'users', 'ข้อมูลรายวิชา': 'book-open-text',
    'โครงสร้างรายวิชา': 'list-tree', 'สร้างใบงาน/แบบทดสอบ': 'file-pen-line', 'คะแนน': 'chart-column',
    'ประกาศหน้าแรก': 'megaphone', 'ประกาศในวิชา': 'megaphone', 'จัดการผู้ใช้งาน': 'user-cog', 'ภาคเรียน': 'calendar-days', 'สร้างวิชาใหม่': 'circle-plus', 'ออกจากระบบ': 'log-out',
    'นักเรียนในวิชา': 'users', 'ช้ากว่าแผน': 'clock-alert', 'งานรอตรวจ': 'hourglass', 'รออนุมัติ*': 'user-check', 'รอตรวจ': 'hourglass',
    'ข้อมูลทั่วไป': 'info', 'คำอธิบายรายวิชา': 'book-open', 'ตัวชี้วัดหรือผลการเรียนรู้': 'target', 'คะแนนและการวัดผล': 'chart-pie',
    'อื่น ๆ': 'shapes', 'สมรรถนะและคุณลักษณะอันพึงประสงค์': 'shapes', 'สื่อและอุปกรณ์ที่ต้องเตรียม': 'package', 'ติดต่อครู': 'message-circle',
    'แผนการเรียนของฉัน': 'calendar-days', 'แผนรายคน': 'calendar-days', 'กำหนดรายหน่วย*': 'calendar-days',
    'ต้องตามก่อน': 'triangle-alert', 'ต้องทำวันนี้': 'clipboard-list', 'คำขอเลื่อนกำหนดส่ง': 'calendar-days', 'ขอเลื่อนกำหนดส่ง': 'calendar-days', 'พักแผน': 'calendar-days', 'นัดหมายที่จะถึง': 'calendar-days', 'คำขอเข้าเรียน': 'user-check', 'งานใกล้ครบกำหนด': 'calendar-days', 'ผลล่าสุดจากครู': 'message-square', 'งานที่ต้องส่ง': 'clipboard-pen', 'สัปดาห์นี้': 'trending-up', 'หน่วยที่กำลังเรียน': 'list-tree', 'ความก้าวหน้าเทียบกับแผน': 'trending-up', 'รายหน่วยของนักเรียน*': 'table-2',
    'วิชาของฉัน': 'book-open', 'งานของฉัน': 'clipboard-list', 'ผลการเรียน': 'chart-column', 'ลงทะเบียนเรียน': 'user-plus',
    'ต้องทำตอนนี้': 'clipboard-list', 'งานที่มอบหมาย': 'clipboard-list', 'คะแนนนักเรียน': 'chart-column',
    'คะแนนระหว่างเทอม': 'chart-column', 'ผลตัดเกรด': 'chart-column', 'ประกาศผลและส่งออก': 'file-text', 'เตือนฉัน': 'triangle-alert', 'ไทม์ไลน์ของฉัน': 'calendar-days', 'ความคืบหน้ารายวิชา': 'trending-up', 'ลงทะเบียนวิชาใหม่': 'user-plus', 'เกณฑ์จบวิชาของคุณ': 'target', 'เชิญนักเรียน': 'user-plus', 'การรับเข้า': 'door-open',
    'นักเรียนในห้อง*': 'users', 'คำเชิญเข้าเรียน': 'inbox', 'สิ่งที่ต้องส่ง': 'clipboard-pen', 'ข้อความจากครู': 'message-square',
    'คำแนะนำจากครู': 'message-square'
  };
  var TARGETS = 'h1, h2, .tabs a, .head .btns a, .menu a, .menu button, .stat .mut';

  function find(text) {
    if (Object.prototype.hasOwnProperty.call(NAMES, text)) return NAMES[text];
    var key = Object.keys(NAMES).filter(function (k) { return k.slice(-1) === '*' && text.indexOf(k.slice(0, -1)) === 0; })[0];
    return key ? NAMES[key] : '';
  }
  function decorate() {
    Array.prototype.forEach.call(document.querySelectorAll(TARGETS), function (node) {
      if (node.querySelector(':scope > svg.ic') || node.closest('.course')) return;
      var first = node.firstChild;
      var name = first && first.nodeType === 3 ? find(first.textContent.trim()) : '';
      if (!name) return;
      node.classList.add('has-ic');
      node.prepend(khit.icon(name));
    });
  }
  // หน้าเว็บวาดใหม่ตลอด จึงเติมไอคอนทุกครั้งที่มีการเปลี่ยนแปลง
  new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
  decorate();
})();
