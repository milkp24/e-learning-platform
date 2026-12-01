// ======================================================
// availability — ช่วงเวลาเปิดทำแบบทดสอบ (Phase 2 เงื่อนไขแบบทดสอบ 1.3)
// Backend ส่ง condition.available_from / available_until (ISO, UTC) และ condition.availability
// ======================================================

export const AVAILABILITY = {
  open: { label: "เปิดให้ทำ", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  not_yet_open: { label: "ยังไม่เปิด", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  closed: { label: "ปิดแล้ว", tone: "bg-rose-50 text-rose-800 border-rose-200" },
};

export const fmtThaiDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "";

/** ข้อความช่วงเวลา เช่น "1 ธ.ค. 2569 09:00 – 10 ธ.ค. 2569 17:00" หรือ "" ถ้าไม่จำกัด */
export function availabilityText(condition) {
  const from = condition?.available_from;
  const until = condition?.available_until;
  if (!from && !until) return "";
  if (from && until) return `${fmtThaiDateTime(from)} – ${fmtThaiDateTime(until)}`;
  if (from) return `เปิด ${fmtThaiDateTime(from)}`;
  return `ปิด ${fmtThaiDateTime(until)}`;
}

/** ISO (UTC) -> ค่าใน <input type="datetime-local"> ตามเวลาเครื่องผู้ใช้ */
export function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ค่าใน datetime-local -> ISO พร้อมเขตเวลา (null ถ้าว่าง) */
export function fromLocalInput(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
