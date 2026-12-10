import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LuCode, LuAward, LuClock, LuPlay, LuPlus, LuEye } from "react-icons/lu";
import { attemptsText, isAttemptsExhausted } from "./attemptsText";
import exerciseService from "../../../../features/exercises/services/exerciseService";
import useAuthStore from "../../../../store/useAuthStore";

/**
 * LessonExercisePanel — แบบฝึกหัดประจำบทเรียน (Phase 2 ข้อ 1–3)
 * ผู้เรียนเห็นปุ่มเข้าทำแบบฝึกหัด ผู้สอนเจ้าของคอร์ส/ผู้ดูแลเห็นปุ่มสร้างแบบฝึกหัดของบทนี้
 * (Backend กรองแบบฝึกหัดที่ยังไม่เผยแพร่ออกจากผู้เรียนให้แล้ว)
 */
function LessonExercisePanel({ classroomId, lessonId, isOwnerOrAdmin = false }) {
  const [exercises, setExercises] = useState([]);
  const { hasRole } = useAuthStore();
  const basePath = hasRole?.("admin") || hasRole?.("super_admin") ? "/admin/exercises" : "/instructor/exercises";

  useEffect(() => {
    let cancelled = false;
    if (!lessonId) return undefined;
    exerciseService
      .getExercises({ lesson_id: lessonId })
      .then((data) => {
        if (!cancelled) setExercises(data.exercises || []);
      })
      .catch(() => {
        if (!cancelled) setExercises([]);
      });
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  if (exercises.length === 0 && !isOwnerOrAdmin) return null;

  return (
    <section id="lesson-exercises" className="rounded-2xl border border-[#E5E9E7] bg-white p-4 sm:p-5 shadow-2xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LuCode className="h-5 w-5 text-[#004643]" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-bold text-[#26332F]">แบบฝึกหัดประจำบทเรียน</h3>
        </div>
        {isOwnerOrAdmin && (
          <Link
            to={`${basePath}/new?lesson_id=${lessonId}&return_to=${encodeURIComponent(`/classrooms/${classroomId}/lessons/${lessonId}`)}`}
            className="inline-flex items-center gap-1 rounded-xl bg-[#ABD1C6] px-3 py-1.5 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9] transition shadow-2xs"
          >
            <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>สร้างแบบฝึกหัด</span>
          </Link>
        )}
      </div>

      {exercises.length === 0 ? (
        <p className="text-xs text-[#6B7773]">ยังไม่มีแบบฝึกหัดสำหรับบทเรียนนี้</p>
      ) : (
        <div className="space-y-2">
          {exercises.map((ex) => {
            const exhausted = !isOwnerOrAdmin && isAttemptsExhausted(ex.max_attempts, ex.my_attempts_used);
            return (
            <div
              key={ex.exercise_id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E5E9E7] p-3"
            >
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#26332F]">{ex.title}</p>
                <p className="text-xs text-[#6B7773] mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{Number(ex.total_score || 0)} คะแนน</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <LuClock className="h-3.5 w-3.5" aria-hidden="true" />
                    {ex.time_limit > 0 ? `${ex.time_limit} นาที` : "ไม่จำกัดเวลา"}
                  </span>
                  <span>•</span>
                  {exhausted ? (
                    <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-bold text-gray-700">
                      {attemptsText(ex.max_attempts, ex.my_attempts_used)}
                    </span>
                  ) : (
                    <span>{attemptsText(ex.max_attempts, isOwnerOrAdmin ? 0 : ex.my_attempts_used)}</span>
                  )}
                  {ex.xp_reward ? (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-amber-800">
                        <LuAward className="h-3.5 w-3.5" aria-hidden="true" />+{ex.xp_reward} XP
                      </span>
                    </>
                  ) : null}
                  {ex.status && ex.status !== "published" && (
                    <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">ฉบับร่าง</span>
                  )}
                </p>
              </div>
              {/* ใช้สิทธิ์ครบ: ไปหน้าเดิมซึ่งจะแสดงผลครั้งล่าสุด (เริ่มใหม่ไม่ได้ ตรวจที่เซิร์ฟเวอร์) */}
              <Link
                to={`/classrooms/${classroomId}/exercises/${ex.exercise_id}`}
                className={
                  exhausted
                    ? "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] transition"
                    : "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#003835] transition shadow-2xs"
                }
              >
                {exhausted ? <LuEye className="h-3.5 w-3.5" aria-hidden="true" /> : <LuPlay className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{exhausted ? "ดูผลล่าสุด" : "ทำแบบฝึกหัด"}</span>
              </Link>
            </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default LessonExercisePanel;
