import { LuCalendarClock } from "react-icons/lu";

/**
 * QuizScheduleFields — วันเปิดและปิดแบบทดสอบ (Phase 2 เงื่อนไขแบบทดสอบ 1.3)
 * ค่าเป็นรูปแบบของ <input type="datetime-local"> ว่าง = ไม่จำกัด
 * ช่อง datetime-local แสดงตามภาษาของเบราว์เซอร์ (เช่น mm/dd/yyyy + AM/PM) ซึ่งกรอกสลับวัน/เดือนได้ง่าย
 * จึงแสดงข้อความยืนยันภาษาไทยใต้ช่อง และบอกสถานะเทียบกับเวลาปัจจุบัน
 */

/** "2026-12-09T09:00" -> "วันพุธที่ 9 ธ.ค. 2569 เวลา 09:00 น." */
function thaiDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date} เวลา ${time} น.`;
}

/** สถานะเมื่อเทียบกับตอนนี้ ช่วยให้รู้ทันทีถ้ากรอกวันผิด */
function statusNow(from, until) {
  const now = Date.now();
  const f = from ? new Date(from).getTime() : null;
  const u = until ? new Date(until).getTime() : null;
  if (f && Number.isNaN(f)) return null;
  if (u && Number.isNaN(u)) return null;
  if (!f && !u) return null;
  if (f && now < f) return { text: "ถ้าบันทึกตอนนี้: ยังไม่เปิดให้ทำ", cls: "text-amber-800" };
  if (u && now > u) return { text: "ถ้าบันทึกตอนนี้: ปิดแล้ว (เลยวันปิดไปแล้ว)", cls: "text-rose-700" };
  return { text: "ถ้าบันทึกตอนนี้: เปิดให้ทำอยู่", cls: "text-emerald-700" };
}

function QuizScheduleFields({ from, until, onFromChange, onUntilChange }) {
  const invalid = from && until && from >= until;
  const input = `w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-[#ABD1C6] ${invalid ? "border-rose-300" : "border-[#E5E9E7]"}`;
  const status = !invalid ? statusNow(from, until) : null;
  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3.5 space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-bold text-[#26332F]">
        <LuCalendarClock className="h-4 w-4 text-[#004643]" aria-hidden="true" />
        ช่วงเวลาเปิดให้ทำ (เว้นว่างได้ถ้าไม่จำกัด)
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-[11px] font-semibold text-[#6B7773]">
          วันและเวลาเปิด
          <input type="datetime-local" value={from} onChange={(e) => onFromChange(e.target.value)} className={input} />
          <span className="block min-h-[1rem] font-bold text-[#004643]" aria-live="polite">
            {from ? `เปิด: ${thaiDateTime(from)}` : "ไม่กำหนดวันเปิด"}
          </span>
        </label>
        <label className="space-y-1 text-[11px] font-semibold text-[#6B7773]">
          วันและเวลาปิด
          <input type="datetime-local" value={until} onChange={(e) => onUntilChange(e.target.value)} className={input} />
          <span className="block min-h-[1rem] font-bold text-[#004643]" aria-live="polite">
            {until ? `ปิด: ${thaiDateTime(until)}` : "ไม่กำหนดวันปิด"}
          </span>
        </label>
      </div>
      {invalid && <p className="text-[11px] text-rose-600">วันปิดต้องอยู่หลังวันเปิด</p>}
      {status && <p className={`text-[11px] font-bold ${status.cls}`}>{status.text}</p>}
    </div>
  );
}

export default QuizScheduleFields;
