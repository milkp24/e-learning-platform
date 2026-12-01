import { LuCalendarClock } from "react-icons/lu";

/**
 * QuizScheduleFields — วันเปิดและปิดแบบทดสอบ (Phase 2 เงื่อนไขแบบทดสอบ 1.3)
 * ค่าเป็นรูปแบบของ <input type="datetime-local"> ว่าง = ไม่จำกัด
 */
function QuizScheduleFields({ from, until, onFromChange, onUntilChange }) {
  const invalid = from && until && from >= until;
  const input = `w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-[#ABD1C6] ${invalid ? "border-rose-300" : "border-[#E5E9E7]"}`;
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
        </label>
        <label className="space-y-1 text-[11px] font-semibold text-[#6B7773]">
          วันและเวลาปิด
          <input type="datetime-local" value={until} onChange={(e) => onUntilChange(e.target.value)} className={input} />
        </label>
      </div>
      {invalid && <p className="text-[11px] text-rose-600">วันปิดต้องอยู่หลังวันเปิด</p>}
    </div>
  );
}

export default QuizScheduleFields;
