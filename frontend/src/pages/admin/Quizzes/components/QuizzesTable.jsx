import {
  LuFileText,
  LuPencil,
  LuTrash2,
  LuListOrdered,
  LuUsers,
  LuPlay,
} from "react-icons/lu";

/**
 * QuizzesTable Component
 * Displays table of quizzes with title, course, questions count, pass score, duration, status, and management action buttons.
 * Follows the Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function QuizzesTable({
  quizzes = [],
  onManageQuestions,
  onEditQuiz,
  onDeleteQuiz,
  onViewAttempts,
  onTakeQuiz,
}) {
  return (
    <div className="rounded-[16px] border border-[#E5E9E7] bg-white shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-[#26332F]">
          <thead className="border-b border-[#E5E9E7] bg-[#FAFAFA] text-xs font-bold uppercase tracking-wider text-[#6B7773]">
            <tr>
              <th className="px-6 py-4">แบบทดสอบ</th>
              <th className="px-6 py-4">หลักสูตร</th>
              <th className="px-6 py-4">จำนวนข้อ</th>
              <th className="px-6 py-4">เกณฑ์ผ่าน</th>
              <th className="px-6 py-4">จำนวนครั้งที่ทำได้</th>
              <th className="px-6 py-4">เวลาสอบ</th>
              <th className="px-6 py-4 text-center">การจัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9E7]">
            {quizzes.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-sm font-semibold text-[#6B7773]">
                  ไม่พบข้อมูลแบบทดสอบที่ตรงกับเงื่อนไข
                </td>
              </tr>
            ) : (
              quizzes.map((q) => {
                const quizId = q.quiz_id || q.id;
                const cond = q.condition || {};
                const passScore = cond.passing_score ?? q.passScore ?? 70;
                const maxAttempts = cond.max_attempts ?? q.max_attempts;
                const duration = cond.time_limit_minutes ?? q.durationMinutes;
                const qCount = q.questions_count ?? q.questionsCount ?? 0;

                return (
                  <tr key={quizId} className="hover:bg-[#FAFAFA] transition duration-150">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
                          <LuFileText className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <span className="font-bold text-[#26332F] block">
                            {q.title}
                          </span>
                          {q.description && (
                            <span className="text-xs text-[#6B7773] line-clamp-1">
                              {q.description}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4 text-xs font-semibold text-[#6B7773]">
                      {q.course_title || q.course || "-"}
                    </td>

                    <td className="px-6 py-4 text-xs font-bold text-[#26332F]">
                      {qCount} ข้อ
                    </td>

                    <td className="px-6 py-4 text-xs font-bold text-emerald-800">
                      {passScore}%
                    </td>

                    <td className="px-6 py-4 text-xs font-medium text-[#26332F]">
                      {maxAttempts ? `${maxAttempts} ครั้ง` : "ไม่จำกัด"}
                    </td>

                    <td className="px-6 py-4 text-xs font-medium text-[#6B7773]">
                      {duration ? `${duration} นาที` : "-"}
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        {/* จัดการคำถาม */}
                        <button
                          type="button"
                          onClick={() => onManageQuestions?.(q)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F] hover:bg-[#ABD1C6] transition cursor-pointer"
                          title="จัดการข้อสอบและคำถาม"
                        >
                          <LuListOrdered className="h-3.5 w-3.5" />
                          <span>จัดการคำถาม</span>
                        </button>

                        {/* ดูประวัติการสอบ */}
                        <button
                          type="button"
                          onClick={() => onViewAttempts?.(q)}
                          className="p-1.5 rounded-lg text-[#6B7773] hover:text-[#26332F] hover:bg-gray-100 transition cursor-pointer"
                          title="ดูประวัติและผลการสอบ"
                        >
                          <LuUsers className="h-4 w-4" />
                        </button>

                        {/* ทดลองทำข้อสอบ */}
                        <button
                          type="button"
                          onClick={() => onTakeQuiz?.(q)}
                          className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                          title="เข้าสู่หน้าทำแบบทดสอบ"
                        >
                          <LuPlay className="h-4 w-4" />
                        </button>

                        {/* แก้ไขแบบทดสอบ */}
                        <button
                          type="button"
                          onClick={() => onEditQuiz?.(q)}
                          className="p-1.5 rounded-lg text-[#26332F] hover:bg-gray-100 transition cursor-pointer"
                          title="แก้ไขการตั้งค่าแบบทดสอบ"
                        >
                          <LuPencil className="h-4 w-4" />
                        </button>

                        {/* ลบแบบทดสอบ */}
                        <button
                          type="button"
                          onClick={() => onDeleteQuiz?.(q)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="ลบแบบทดสอบ"
                        >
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
