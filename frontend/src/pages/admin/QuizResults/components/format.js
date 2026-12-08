// ======================================================
// format.js — ตัวช่วยจัดรูปแบบตัวเลขในหน้า ผลการทดสอบ
// ค่าที่ไม่มีข้อมูล (null/undefined) แสดงเป็น "-" เสมอ ไม่แสดงตัวเลขสมมติ
// ======================================================

export const DASH = "-";

export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : DASH;

export const fmtDuration = (secs) => {
  if (secs == null) return DASH;
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h} ชม. ${m} นาที`;
  if (m > 0) return `${m} นาที ${s} วินาที`;
  return `${s} วินาที`;
};

const trimNum = (n) => (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2))));

export const fmtPercent = (v) => (v == null ? DASH : `${trimNum(v)}%`);

export const fmtScore = (score, total) => (score == null ? DASH : `${trimNum(score)}${total != null ? ` / ${trimNum(total)}` : ""}`);

export const isExpired = (attempt) => !attempt?.graded;

export const TYPE_LABELS = {
  multiple_choice: "ปรนัย",
  true_false: "ถูก/ผิด",
  image_choice: "เลือกรูปภาพ",
  matching: "จับคู่",
  ordering: "เรียงลำดับ",
  short_answer: "พิมพ์คำตอบ",
  scenario: "สถานการณ์",
  simulation: "จำลอง",
  architecture_builder: "สถาปัตยกรรม",
};
