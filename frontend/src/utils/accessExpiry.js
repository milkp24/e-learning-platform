// ข้อ 1.7 ตัวช่วยแสดงวันหมดอายุสิทธิ์การใช้งาน (เวลาไทย)
const TH_DATE = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });

export function formatExpiryDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : TH_DATE.format(d);
}

/** "YYYY-MM-DD" ตามเวลาไทย ใช้เป็นค่าเริ่มของ <input type="date"> */
export function toBangkokDateInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(d);
}

/** วันที่ห่างจากวันนี้ n วัน รูปแบบ YYYY-MM-DD (เวลาไทย) */
export function bangkokDatePlusDays(days) {
  return toBangkokDateInput(new Date(Date.now() + days * 86400000).toISOString());
}

/** จำนวนวันที่เหลือ (ปัดขึ้น) ติดลบ = หมดแล้ว */
export function daysLeft(iso) {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}
