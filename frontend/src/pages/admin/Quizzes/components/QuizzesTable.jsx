import {
  LuFileText,
  LuPencil,
  LuTrash2,
  LuListOrdered,
  LuUsers,
  LuPlay,
  LuChartColumn,
  LuCircleCheck,
  LuCircleX,
} from "react-icons/lu";
import { AVAILABILITY, availabilityText } from "../../../../features/quizzes/utils/availability";

/**
 * QuizzesTable — รายการแบบทดสอบ (Phase 2 หน้าจัดการแบบทดสอบ 1.2)
 * คอลัมน์: แบบทดสอบ/บท, หลักสูตร, จำนวนข้อ, เงื่อนไข, ช่วงเปิดทำ, ผลการทำ (ส่งแล้ว/ผ่าน/ไม่ผ่าน), การจัดการ
 */
function QuizzesTable({
  quizzes = [],
  onManageQuestions,
  onEditQuiz,
  onDeleteQuiz,
  onViewAttempts,
  onViewResults,
  onTakeQuiz,
}) {
  const btn = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E9E7] bg-white text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer";
  return (
    <div className="rounded-[16px] border border-[#E5E9E7] bg-white shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E5E9E7] bg-[#FAFAFA] text-xs font-bold uppercase tracking-wider text-[#6B7773]">
            <tr>
              <th className="px-5 py-4">แบบทดสอบ</th>
              <th className="px-4 py-4">หลักสูตร</th>
              <th className="px-4 py-4 text-center">จำนวนข้อ</th>
              <th className="px-4 py-4">เงื่อนไข</th>
              <th className="px-4 py-4">ช่วงเปิดทำ</th>
              <th className="px-4 py-4">ผลการทำ</th>
              <th className="px-5 py-4 text-right">การจัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9E7]">
            {quizzes.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-sm font-semibold text-[#6B7773]">
                  ไม่พบแบบทดสอบตามเงื่อนไขที่เลือก
                </td>
              </tr>
            ) : (
              quizzes.map((q) => {
                const cond = q.condition || {};
                const avail = AVAILABILITY[cond.availability] || AVAILABILITY.open;
                const period = availabilityText(cond);
                const st = q.stats || { submissions: 0, learners: 0, passed: 0, failed: 0 };
                return (
                  <tr key={q.quiz_id} className="hover:bg-[#FAFAFA]/60 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
                          <LuFileText className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-[#26332F]">{q.title}</p>
                          <p className="text-[11px] text-[#6B7773]">{q.lesson_title ? `ท้ายบท: ${q.lesson_title}` : "แบบทดสอบของทั้งคอร์ส"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs font-semibold text-[#6B7773]">{q.course_title || "-"}</td>
                    <td className="px-4 py-4 text-center text-xs font-bold text-[#26332F]">{q.questions_count ?? 0}</td>
                    <td className="px-4 py-4 text-[11px] leading-relaxed text-[#26332F] whitespace-nowrap">
                      <div>ผ่าน {cond.passing_score ?? 70}%</div>
                      <div className="text-[#6B7773]">{cond.max_attempts ? `${cond.max_attempts} ครั้ง` : "ไม่จำกัดครั้ง"} · {cond.time_limit_minutes ? `${cond.time_limit_minutes} นาที` : "ไม่จำกัดเวลา"}</div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold ${avail.tone}`}>{avail.label}</span>
                      {period && <p className="mt-1 text-[10px] text-[#6B7773] whitespace-nowrap">{period}</p>}
                    </td>
                    <td className="px-4 py-4 text-xs whitespace-nowrap">
                      <div className="text-[#26332F]">ส่ง {st.submissions} ครั้ง · ผู้เรียน {st.learners ?? 0} คน</div>
                      <div className="mt-0.5 flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1 text-emerald-700"><LuCircleCheck className="h-3.5 w-3.5" aria-hidden="true" />ผ่าน {st.passed} คน</span>
                        <span className="inline-flex items-center gap-1 text-rose-700"><LuCircleX className="h-3.5 w-3.5" aria-hidden="true" />ไม่ผ่าน {st.failed} คน</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => onManageQuestions?.(q)} className={btn} title="จัดการคำถาม" aria-label={`จัดการคำถาม ${q.title}`}>
                          <LuListOrdered className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => onViewResults?.(q)} className={btn} title="ดูผลการทดสอบ" aria-label={`ดูผลการทดสอบ ${q.title}`}>
                          <LuChartColumn className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => onViewAttempts?.(q)} className={btn} title="ประวัติการทำ" aria-label={`ประวัติการทำ ${q.title}`}>
                          <LuUsers className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => onTakeQuiz?.(q)} className={btn} title="ทดลองทำแบบทดสอบ" aria-label={`ทดลองทำ ${q.title}`}>
                          <LuPlay className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => onEditQuiz?.(q)} className={btn} title="แก้ไขการตั้งค่า" aria-label={`แก้ไข ${q.title}`}>
                          <LuPencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => onDeleteQuiz?.(q)} className={`${btn} text-rose-600 hover:bg-rose-50`} title="ลบแบบทดสอบ" aria-label={`ลบ ${q.title}`}>
                          <LuTrash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default QuizzesTable;
