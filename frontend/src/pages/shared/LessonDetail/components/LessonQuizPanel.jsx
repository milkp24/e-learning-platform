import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LuClipboardCheck, LuPlay, LuClock, LuPlus, LuListChecks, LuEye } from "react-icons/lu";
import { attemptsText, isAttemptsExhausted } from "./attemptsText";
import CreateQuizModal from "../../../admin/Quizzes/components/CreateQuizModal";
import ManageQuestionsModal from "../../../admin/Quizzes/components/ManageQuestionsModal";
import { notify } from "../../../../store/useToastStore";
import quizService from "../../../../features/quizzes/services/quizService";
import { availabilityText } from "../../../../features/quizzes/utils/availability";

/**
 * LessonQuizPanel — แบบทดสอบท้ายบทของบทเรียนนี้ (Phase 2 ข้อ 15, UAT-046)
 * ดึงแบบทดสอบของคอร์สแล้วแสดงเฉพาะที่ผูกกับบทเรียนปัจจุบัน
 * ถ้าบทยังไม่เรียนจบ จะแสดงข้อความชวนให้เรียนให้จบก่อน แต่ยังกดเข้าได้
 * (บทถัดไปปลดล็อกเมื่อกดปุ่ม "เรียนจบแล้ว" เท่านั้น สอบผ่านไม่นับเป็นการจบบท — Phase 2 I-01)
 */
function LessonQuizPanel({ classroomId, lessonId, isCompleted = false, canManage = false, contextLabel = "" }) {
  const [quizzes, setQuizzes] = useState([]);
  // ผู้สอน/Admin สร้างแบบทดสอบท้ายบทได้จากหน้านี้เลย แล้วเพิ่มคำถามต่อทันที
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [manageQuiz, setManageQuiz] = useState(null);

  const loadQuizzes = useCallback(async () => {
    if (!classroomId || !lessonId) return;
    try {
      const data = await quizService.getClassroomQuizzes(classroomId);
      setQuizzes((data.quizzes || []).filter((q) => String(q.lesson_id) === String(lessonId)));
    } catch {
      setQuizzes([]);
    }
  }, [classroomId, lessonId]);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const handleCreate = async (formData) => {
    setCreating(true);
    try {
      const res = await quizService.createQuiz({ ...formData, course_id: classroomId, lesson_id: lessonId });
      setIsCreateOpen(false);
      notify.success("สร้างแบบทดสอบแล้ว เพิ่มคำถามต่อได้เลย");
      await loadQuizzes();
      if (res?.quiz) setManageQuiz(res.quiz);
    } catch (err) {
      notify.error(err.response?.data?.message || "สร้างแบบทดสอบไม่สำเร็จ");
    } finally {
      setCreating(false);
    }
  };

  if (quizzes.length === 0 && !canManage) return null;

  return (
    <section id="lesson-quiz" className="rounded-2xl border border-[#E5E9E7] bg-white p-4 sm:p-5 shadow-2xs space-y-3 scroll-mt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LuClipboardCheck className="h-5 w-5 text-[#004643]" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-bold text-[#26332F]">แบบทดสอบท้ายบท</h3>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#ABD1C6] px-3 py-1.5 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9] transition shadow-2xs cursor-pointer"
          >
            <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>สร้างแบบทดสอบ</span>
          </button>
        )}
      </div>
      {canManage && quizzes.length === 0 && (
        <p className="text-xs text-[#6B7773]">ยังไม่มีแบบทดสอบท้ายบทสำหรับบทเรียนนี้</p>
      )}
      {!isCompleted && quizzes.length > 0 && (
        <p className="text-xs text-[#6B7773]">แนะนำให้เรียนบทนี้ให้จบก่อนทำแบบทดสอบ</p>
      )}
      <div className="space-y-2">
        {quizzes.map((quiz) => {
          const cond = quiz.condition || {};
          const availability = cond.availability || "open";
          const period = availabilityText(cond);
          const exhausted = !canManage && isAttemptsExhausted(cond.max_attempts, quiz.my_attempts_used);
          return (
            <div
              key={quiz.quiz_id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E5E9E7] p-3"
            >
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#26332F]">{quiz.title}</p>
                <p className="text-xs text-[#6B7773] mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{quiz.questions_count ?? 0} ข้อ</span>
                  <span>•</span>
                  <span>เกณฑ์ผ่าน {cond.passing_score ?? 70}%</span>
                  <span>•</span>
                  {exhausted ? (
                    <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-bold text-gray-700">
                      {attemptsText(cond.max_attempts, quiz.my_attempts_used)}
                    </span>
                  ) : (
                    <span>{attemptsText(cond.max_attempts, canManage ? 0 : quiz.my_attempts_used)}</span>
                  )}
                  {cond.time_limit_minutes ? (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <LuClock className="h-3.5 w-3.5" aria-hidden="true" />
                        {cond.time_limit_minutes} นาที
                      </span>
                    </>
                  ) : null}
                </p>
                {period && <p className="text-[11px] text-[#6B7773] mt-0.5">ช่วงเวลาทำ: {period}</p>}
              </div>
              {availability !== "open" && !canManage ? (
                <span className="inline-flex items-center justify-center rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#6B7773]">
                  {availability === "closed" ? "ปิดแล้ว" : "ยังไม่เปิดให้ทำ"}
                </span>
              ) : (
              <div className="flex items-center gap-2">
              {canManage && (
                <button
                  type="button"
                  onClick={() => setManageQuiz(quiz)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-3 py-2 text-xs font-semibold text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
                >
                  <LuListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>จัดการคำถาม</span>
                </button>
              )}
              <Link
                to={`/classrooms/${classroomId}/quizzes/${quiz.quiz_id}`}
                className={
                  exhausted
                    ? "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] transition"
                    : "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#003835] transition shadow-2xs"
                }
              >
                {exhausted ? <LuEye className="h-3.5 w-3.5" aria-hidden="true" /> : <LuPlay className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{canManage ? "ทดลองทำ" : exhausted ? "ดูผลล่าสุด" : "ทำแบบทดสอบ"}</span>
              </Link>
              </div>
              )}
            </div>
          );
        })}
      </div>

      {isCreateOpen && (
        <CreateQuizModal
          isOpen
          onClose={() => setIsCreateOpen(false)}
          onSubmit={handleCreate}
          loading={creating}
          initialCourseId={classroomId}
          initialLessonId={lessonId}
          contextLabel={contextLabel}
        />
      )}
      <ManageQuestionsModal
        isOpen={Boolean(manageQuiz)}
        onClose={() => setManageQuiz(null)}
        quiz={manageQuiz}
        onQuestionsUpdated={loadQuizzes}
      />
    </section>
  );
}

export default LessonQuizPanel;
