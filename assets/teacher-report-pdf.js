// ดาวน์โหลดรายงานเป็นไฟล์ PDF (ใช้บนมือถือที่สั่งพิมพ์ไม่ได้) : วาดแต่ละหน้ารายงานเป็นภาพ แล้วรวมเป็น A4
// ไลบรารีโหลดตอนกดปุ่มเท่านั้น
(function () {
  var LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
  var W = 704, PAGE_H = 1033; // กว้างเนื้อหา 186 มม. ที่ 96 จุดต่อนิ้ว ; สูง 273 มม.
  function loadScript(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('โหลดตัวสร้าง PDF ไม่ได้ ตรวจสอบอินเทอร์เน็ต')); };
      document.head.append(s);
    });
  }
  function libs() {
    if (window.html2canvas && window.jspdf) return Promise.resolve();
    return loadScript(LIBS[0]).then(function () { return loadScript(LIBS[1]); });
  }
  // จุดตัดหน้าที่เหมาะ: ขอบล่างของแถวตาราง/กล่อง/ย่อหน้า (ไม่ตัดกลางบรรทัด)
  function cuts(node) {
    var top = node.getBoundingClientRect().top, out = [];
    node.querySelectorAll('tr,.rbox,li,p,.rf,.rsb,.rch,.rkpis,.rtable').forEach(function (e) {
      var b = e.getBoundingClientRect().bottom - top; if (b > 0) out.push(Math.round(b));
    });
    return out.sort(function (a, b) { return a - b; });
  }
  function slices(h, cs) {
    var list = [], start = 0;
    while (start < h - 2) {
      var end = start + PAGE_H;
      if (end >= h) end = h;
      else {
        var best = 0;
        cs.forEach(function (c) { if (c > start + PAGE_H * 0.45 && c <= end && c > best) best = c; });
        if (best) end = best;
      }
      list.push([start, end]); start = end;
    }
    return list;
  }
  // doc = ส่วน .rpt ที่แสดงรายงาน ; onStep(ข้อความ) ; คืน Promise
  khit.downloadPdf = function (doc, fileName, onStep) {
    var host;
    return libs().then(function () { return document.fonts && document.fonts.ready; }).then(function () {
      host = document.createElement('div'); host.className = 'rpt pdf';
      host.style.cssText = 'position:fixed;left:0;top:0;width:' + W + 'px;z-index:-1;background:#fff';
      document.body.append(host);
      var secs = Array.prototype.slice.call(doc.children), pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), first = true, chain = Promise.resolve(), n = 0;
      secs.forEach(function (s, idx) {
        chain = chain.then(function () {
          var c = s.cloneNode(true);
          c.querySelectorAll('.noprint').forEach(function (x) { x.remove(); });
          host.replaceChildren(c);
          var cs = cuts(c), h = Math.ceil(c.getBoundingClientRect().height);
          onStep('กำลังสร้าง PDF ' + (idx + 1) + '/' + secs.length);
          return window.html2canvas(c, { scale: 1.6, backgroundColor: '#ffffff', useCORS: true, logging: false, width: W, windowWidth: W }).then(function (cv) {
            var k = cv.height / h;
            slices(h, cs).forEach(function (sl) {
              var sy = Math.round(sl[0] * k), sh = Math.max(1, Math.round((sl[1] - sl[0]) * k)), part = document.createElement('canvas');
              part.width = cv.width; part.height = sh;
              part.getContext('2d').drawImage(cv, 0, sy, cv.width, sh, 0, 0, cv.width, sh);
              if (!first) pdf.addPage(); first = false;
              pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 12, 12, 186, 186 * sh / cv.width);
              n++;
            });
          });
        });
      });
      return chain.then(function () { onStep('กำลังบันทึกไฟล์'); pdf.save(fileName.replace(/[\\/:*?"<>|]+/g, '-') + '.pdf'); return n; });
    }).then(function (n) { if (host) host.remove(); return n; }, function (e) { if (host) host.remove(); throw e; });
  };
})();
