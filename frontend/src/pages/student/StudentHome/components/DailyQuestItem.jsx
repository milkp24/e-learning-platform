import { Link } from "react-router-dom";
import { LuCheck, LuChevronRight } from "react-icons/lu";

/**
 * ภารกิจหนึ่งรายการ (อ่านอย่างเดียว) สถานะมาจากการส่งแบบฝึกหัดจริง
 * กดแล้วไปหน้าแบบฝึกหัดที่มีภารกิจนี้ (เดิมกดเพื่อติ๊กเองได้ แต่ไม่ได้บันทึกที่ไหน)
 */
function DailyQuestItem({ quest }) {
  const href = quest.course_id && quest.exercise_id ? `/classrooms/${quest.course_id}/exercises/${quest.exercise_id}` : null;
  const body = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${
            quest.completed ? "border-emerald-300 bg-emerald-100 text-emerald-700" : "border-gray-300 bg-white"
          }`}
        >
          {quest.completed ? <LuCheck className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" /> : null}
        </span>
        <div className="min-w-0">
          <span className={`block truncate text-xs font-bold ${quest.completed ? "opacity-70" : ""}`}>{quest.title}</span>
          {quest.lesson_title && <span className="block truncate text-[11px] text-[#6B7773]">{quest.lesson_title}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="rounded-lg bg-emerald-100/70 px-2.5 py-1 text-xs font-bold text-emerald-700">
          {quest.completed ? "สำเร็จแล้ว" : `+${quest.xp} XP`}
        </span>
        {href && <LuChevronRight className="h-4 w-4 text-[#6B7773]" aria-hidden="true" />}
      </div>
    </>
  );
  const className = `flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition ${
    quest.completed ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-[#FAFAFA] border-[#E5E9E7] text-gray-700"
  }`;

  return href ? (
    <Link to={href} className={`${className} hover:border-[#ABD1C6]`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export default DailyQuestItem;
