import { Link } from "react-router-dom";
import useAuthStore from "../../../../store/useAuthStore";
import { AVAILABILITY, availabilityText } from "../../../../features/quizzes/utils/availability";
import { attemptsText, isAttemptsExhausted } from "../../LessonDetail/components/attemptsText";
import {
  LuFileText,
  LuClock,
  LuPlay,
  LuLock,
  LuPlus,
  LuSettings,
} from "react-icons/lu";

/**
 * QuizzesSection Component
 * แสดงรายการแบบทดสอบในหน้ารายละเอียดห้องเรียน (ClassroomDetail)
 * สำหรับนักเรียน: กดทำข้อสอบ (ตรวจสถานะการลงทะเบียนและสิทธิ์)
 * สำหรับผู้สอน/แอดมิน: ปุ่มจัดการข้อสอบและสร้างข้อสอบใหม่
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function QuizzesSection({
  quizzes = [],
  classroomId,
  isOwnerOrAdmin,
  isEnrolled,
  isGuest = false,
  onOpenLockModal,
  onCreateQuiz,
}) {
  // ผู้ดูแลไปหน้าจัดการของ Admin ส่วนอาจารย์ไปหน้าแบบทดสอบของอาจารย์
  const { hasRole } = useAuthStore();
  const manageQuizzesPath =
    hasRole?.("admin") || hasRole?.("super_admin") ? "/admin/quizzes" : "/instructor/quizzes";

  return (
    <div className="space-y-4">
      {/* Header ของ Section */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#26332F]">
            แบบทดสอบและข้อสอบวัดผล
          </h3>
          <p className="text-xs text-[#6B7773] mt-0.5">
            ทดสอบความรู้ความเข้าใจจากบทเรียน พร้อมตรวจคำตอบและคำนวณคะแนนอัตโนมัติ
          </p>
        </div>

        {isOwnerOrAdmin && (
          <Link
            to={manageQuizzesPath}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#ABD1C6] px-3.5 py-2 text-xs font-bold text-[#26332F] hover:bg-[#9bc3b7] transition cursor-pointer shadow-2xs"
          >
            <LuSettings className="h-4 w-4" />
            <span>จัดการแบบทดสอบทั้งหมด</span>
          </Link>
        )}
      </div>

      {/* รายการข้อสอบ */}
      {quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E9E7] p-12 text-center bg-[#FAFAFA]">
          <LuFileText className="h-10 w-10 text-[#6B7773]/40 mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#6B7773]">
            ยังไม่มีแบบทดสอบในคอร์สเรียนนี้
          </p>
          {isOwnerOrAdmin && (
            <Link
              to={manageQuizzesPath}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#26332F] px-4 py-2 text-xs font-bold text-white hover:bg-[#26332F]/90 transition cursor-pointer shadow-xs"
            >
              <LuPlus className="h-4 w-4" />
              <span>สร้างแบบทดสอบแรก</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {quizzes.map((quiz) => {
            const qId = quiz.quiz_id || quiz.id;
            const cond = quiz.condition || {};
            const passScore = cond.passing_score ?? 70;
            const maxAttempts = cond.max_attempts;
            const duration = cond.time_limit_minutes;
            const qCount = quiz.questions_count ?? 0;
            const availability = cond.availability || "open";
            const period = availabilityText(cond);
            // ใช้สิทธิ์ของผู้เรียนคนนี้ (ให้ตรงกับหน้าบทเรียน: ครบแล้วไม่แสดงปุ่มเข้าทำ)
            const usedAttempts = quiz.my_attempts_used;
            const exhausted = !isOwnerOrAdmin && (quiz.my_can_attempt === false || isAttemptsExhausted(maxAttempts, usedAttempts));

            return (
              <div
                key={qId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4.5 rounded-2xl border border-[#E5E9E7] bg-white hover:border-[#ABD1C6] transition shadow-2xs"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
                    <LuFileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm sm:text-base text-[#26332F]">
                      {quiz.title}
                    </h4>
                    {period && (
                      <p className="text-[11px] text-[#6B7773] mt-0.5">
                        <span className={`mr-1.5 inline-block rounded-full border px-1.5 py-px text-[10px] font-bold ${AVAILABILITY[availability]?.tone || ""}`}>
                          {AVAILABILITY[availability]?.label}
                        </span>
                        {period}
                      </p>
                    )}
                    {quiz.lesson_title && (
                      <p className="text-[11px] font-semibold text-[#004643] mt-0.5">
                        แบบทดสอบท้ายบท
                        {quiz.lesson_sequence_no ? ` บทที่ ${quiz.lesson_sequence_no}` : ""}: {quiz.lesson_title}
                      </p>
                    )}
                    {quiz.description && (
                      <p className="text-xs text-[#6B7773] mt-0.5 line-clamp-1">
                        {quiz.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs font-semibold text-[#6B7773]">
                      <span className="text-[#26332F]">
                        {qCount} ข้อคำถาม
                      </span>
                      <span>•</span>
                      <span className="text-emerald-800">
                        เกณฑ์ผ่าน {passScore}%
                      </span>
                      <span>•</span>
                      <span>
                        {usedAttempts != null && !isOwnerOrAdmin
                          ? attemptsText(maxAttempts, usedAttempts)
                          : maxAttempts ? `ทำได้ ${maxAttempts} ครั้ง` : "ทำได้ไม่จำกัด"}
                      </span>
                      {duration && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <LuClock className="h-3.5 w-3.5" />
                            <span>{duration} นาที</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* ปุ่มเริ่มทำข้อสอบ */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  {isGuest ? (
                    <button
                      type="button"
                      onClick={() => onOpenLockModal?.(quiz.title)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#ABD1C6] bg-white px-4 py-2 text-xs font-semibold text-[#004643] hover:bg-[#004643] hover:text-white transition cursor-pointer shadow-2xs"
                    >
                      <LuLock className="h-4 w-4" aria-hidden="true" />
                      <span>ทำแบบทดสอบ</span>
                    </button>
                  ) : availability !== "open" && !isOwnerOrAdmin ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#6B7773]">
                      <LuClock className="h-4 w-4" aria-hidden="true" />
                      <span>{availability === "closed" ? "ปิดแล้ว" : "ยังไม่เปิดให้ทำ"}</span>
                    </span>
                  ) : quiz.is_locked && !isOwnerOrAdmin ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#6B7773]">
                      <LuLock className="h-4 w-4" aria-hidden="true" />
                      <span>เรียนบทก่อนหน้าให้จบก่อน</span>
                    </span>
                  ) : isEnrolled && exhausted ? (
                    <Link
                      to={`/classrooms/${classroomId}/quizzes/${qId}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#ABD1C6] bg-white px-4 py-2 text-xs font-semibold text-[#004643] hover:bg-[#ABD1C6]/20 transition shadow-2xs"
                    >
                      <LuFileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>ดูผลล่าสุด</span>
                    </Link>
                  ) : isEnrolled || isOwnerOrAdmin ? (
                    <Link
                      to={`/classrooms/${classroomId}/quizzes/${qId}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#003835] transition shadow-2xs"
                    >
                      <LuPlay className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>เข้าทำข้อสอบ</span>
                    </Link>
                  ) : (
                    <span className="text-xs text-gray-400 italic">
                      ต้องลงทะเบียนเรียนก่อน
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default QuizzesSection;
