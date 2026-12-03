import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LuClipboardCheck, LuPlay, LuClock } from "react-icons/lu";
import quizService from "../../../../features/quizzes/services/quizService";
import { availabilityText } from "../../../../features/quizzes/utils/availability";

/**
 * LessonQuizPanel — แบบทดสอบท้ายบทของบทเรียนนี้ (Phase 2 ข้อ 15, UAT-046)
 * ดึงแบบทดสอบของคอร์สแล้วแสดงเฉพาะที่ผูกกับบทเรียนปัจจุบัน
 * ถ้าบทยังไม่เรียนจบ จะแสดงข้อความชวนให้เรียนให้จบก่อน แต่ยังกดเข้าได้
 * (บทถัดไปปลดล็อกเมื่อกดปุ่ม "เรียนจบแล้ว" เท่านั้น สอบผ่านไม่นับเป็นการจบบท — Phase 2 I-01)
 */
function LessonQuizPanel({ classroomId, lessonId, isCompleted = false, canManage = false }) {
  const [quizzes, setQuizzes] = useState([]);

  useEffect(() => {
    let cancelled = false;
    if (!classroomId || !lessonId) return undefined;
    quizService
      .getClassroomQuizzes(classroomId)
      .then((data) => {
        if (cancelled) return;
        setQuizzes((data.quizzes || []).filter((q) => String(q.lesson_id) === String(lessonId)));
      })
      .catch(() => {
        if (!cancelled) setQuizzes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [classroomId, lessonId]);

  if (quizzes.length === 0) return null;

  return (
    <section id="lesson-quiz" className="rounded-2xl border border-[#E5E9E7] bg-white p-4 sm:p-5 shadow-2xs space-y-3 scroll-mt-4">
      <div className="flex items-center gap-2">
        <LuClipboardCheck className="h-5 w-5 text-[#004643]" aria-hidden="true" />
        <h3 className="text-sm sm:text-base font-bold text-[#26332F]">แบบทดสอบท้ายบท</h3>
      </div>
      {!isCompleted && (
        <p className="text-xs text-[#6B7773]">แนะนำให้เรียนบทนี้ให้จบก่อนทำแบบทดสอบ</p>
      )}
      <div className="space-y-2">
        {quizzes.map((quiz) => {
          const cond = quiz.condition || {};
          const availability = cond.availability || "open";
          const period = availabilityText(cond);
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
              <Link
                to={`/classrooms/${classroomId}/quizzes/${quiz.quiz_id}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#003835] transition shadow-2xs"
              >
                <LuPlay className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ทำแบบทดสอบ</span>
              </Link>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default LessonQuizPanel;
