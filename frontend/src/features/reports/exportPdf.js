// =====================================================================
// ข้อ 32: ส่งออกรายงานเป็นไฟล์ PDF (ดาวน์โหลดทันที ไม่ต้องผ่านหน้าต่างพิมพ์)
// Library ที่ใช้:
//   - html2canvas-pro : แปลงหน้ารายงาน (HTML + Tailwind) เป็นภาพ ได้ตาราง สี และ layout เหมือนบนจอ
//                       (ใช้รุ่น -pro เพราะรองรับสีแบบ oklch ของ Tailwind v4 ที่ html2canvas ปกติอ่านไม่ได้)
//   - jsPDF           : สร้างไฟล์ PDF ขนาด A4 แล้วแบ่งภาพเป็นหลายหน้าเมื่อรายงานยาวเกินหนึ่งหน้า
// ทั้งสองตัวโหลดแบบ dynamic import เฉพาะตอนกดปุ่ม จึงไม่ทำให้หน้าเว็บโหลดช้าลง
// =====================================================================

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_MM = 10;

/**
 * สร้าง PDF จาก element แล้วดาวน์โหลด
 * - ส่วนที่มีคลาส print:hidden (ปุ่ม ตัวเลือกช่วงวันที่) หรือ data-pdf-ignore จะไม่ถูกใส่ในไฟล์
 */
export async function exportElementToPdf(element, filename = "report.pdf") {
  if (!element) throw new Error("ไม่พบเนื้อหารายงานที่จะส่งออก");

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  const canvas = await html2canvas(element, {
    scale: 2, // ความคมชัด 2 เท่า ตัวอักษรไทยอ่านง่ายเมื่อซูม
    backgroundColor: "#FFFFFF",
    useCORS: true,
    ignoreElements: (el) =>
      el.classList?.contains("print:hidden") || el.hasAttribute?.("data-pdf-ignore"),
  });

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const contentWidth = A4_WIDTH_MM - MARGIN_MM * 2;
  const contentHeight = A4_HEIGHT_MM - MARGIN_MM * 2;

  // ความสูงของภาพ 1 หน้า A4 (หน่วย pixel ของ canvas)
  const pxPerMm = canvas.width / contentWidth;
  const pageHeightPx = Math.floor(contentHeight * pxPerMm);

  let offsetPx = 0;
  let pageIndex = 0;
  while (offsetPx < canvas.height) {
    const sliceHeight = Math.min(pageHeightPx, canvas.height - offsetPx);
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = sliceHeight;
    slice.getContext("2d").drawImage(canvas, 0, offsetPx, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

    if (pageIndex > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.95), "JPEG", MARGIN_MM, MARGIN_MM, contentWidth, sliceHeight / pxPerMm);

    offsetPx += sliceHeight;
    pageIndex += 1;
  }

  pdf.save(filename);
  return filename;
}
