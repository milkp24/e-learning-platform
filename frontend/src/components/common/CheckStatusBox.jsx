import { LuCircleCheck, LuCircleX } from "react-icons/lu";

// ======================================================
// CheckStatusBox — กรอบแจ้งผลปุ่ม "ตรวจคำตอบ" (ใช้ร่วมกันทุกกิจกรรมที่ตรวจระหว่างทำได้)
// - ตอบถูก: กรอบสีเขียว "ผ่านการตรวจสอบแล้ว" / "คุณสามารถดำเนินการต่อได้"
// - ตอบผิด: กรอบสีแดง "ยังไม่ผ่านการตรวจสอบ" / "ลองทบทวนคำตอบของคุณอีกครั้ง"
//   ห้ามใส่เฉลย คำใบ้ ตัวอักษรที่ถูก หรือตำแหน่งที่ผิด เพื่อไม่ให้ผู้เรียนเดาคำตอบได้
// บอกสถานะด้วยไอคอน + ข้อความ + สี (ไม่ใช้สีอย่างเดียว) และประกาศผ่าน role="status"
// children = เนื้อหาเสริมที่แสดงได้เฉพาะตอนผ่านแล้ว (เช่น คำอธิบายของคำถามแทรก)
// ======================================================

export const CHECK_STATUS_TEXT = {
  correct: { title: "ผ่านการตรวจสอบแล้ว", subtitle: "คุณสามารถดำเนินการต่อได้" },
  incorrect: { title: "ยังไม่ผ่านการตรวจสอบ", subtitle: "ลองทบทวนคำตอบของคุณอีกครั้ง" },
};

function CheckStatusBox({ id, isCorrect, className = "", children = null }) {
  const Icon = isCorrect ? LuCircleCheck : LuCircleX;
  const text = isCorrect ? CHECK_STATUS_TEXT.correct : CHECK_STATUS_TEXT.incorrect;
  return (
    <div
      id={id}
      role="status"
      className={`mt-2 rounded-xl border-2 p-3.5 space-y-2 ${
        isCorrect ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-rose-500 bg-rose-50 text-rose-900"
      } ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${isCorrect ? "text-emerald-700" : "text-rose-700"}`} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-bold">{text.title}</p>
          <p className="text-xs">{text.subtitle}</p>
        </div>
      </div>
      {isCorrect && children}
    </div>
  );
}

export default CheckStatusBox;
