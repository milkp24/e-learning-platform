import { useState, useEffect } from "react";
import { validateQuizForm, FormErrors } from "./quizFormValidation";
import { LuX } from "react-icons/lu";
import LessonSelect from "./LessonSelect";
import QuizScheduleFields from "./QuizScheduleFields";
import { fromLocalInput, toLocalInput } from "../../../../features/quizzes/utils/availability";

/**
 * EditQuizModal Component
 * ป๊อปอัปสำหรับแก้ไขข้อมูลแบบทดสอบ เกณฑ์คะแนนผ่าน และจำนวนครั้ง
 * ปฏิบัติตาม Jade Design System
 */
function EditQuizModal({
  isOpen,
  onClose,
  quiz,
  onSubmit,
  loading = false,
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [passingScore, setPassingScore] = useState(70);
  const [maxAttempts, setMaxAttempts] = useState("");
  const [timeLimit, setTimeLimit] = useState("");
  const [openAt, setOpenAt] = useState("");
  const [closeAt, setCloseAt] = useState("");
  const [formErrors, setFormErrors] = useState([]);
  // เปิดฟอร์มใหม่ทุกครั้ง ล้างข้อความ error เดิม
  useEffect(() => {
    if (isOpen) setFormErrors([]);
  }, [isOpen]);
  const [lessonId, setLessonId] = useState("");

  useEffect(() => {
    if (quiz) {
      setTitle(quiz.title || "");
      setDescription(quiz.description || "");
      setPassingScore(quiz.condition?.passing_score ?? 70);
      setMaxAttempts(quiz.condition?.max_attempts ?? "");
      setTimeLimit(quiz.condition?.time_limit_minutes ?? "");
      setLessonId(quiz.lesson_id || "");
      setOpenAt(toLocalInput(quiz.condition?.available_from));
      setCloseAt(toLocalInput(quiz.condition?.available_until));
    }
  }, [quiz]);

  if (!isOpen || !quiz) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const errors = validateQuizForm({
      title, requireCourse: false, passingScore, maxAttempts, timeLimit, openAt, closeAt,
    });
    setFormErrors(errors);
    if (errors.length > 0) return;

    onSubmit({
      title: title.trim(),
      description: description.trim() || null,
      lesson_id: lessonId || null,
      passing_score: Number(passingScore),
      max_attempts: maxAttempts ? Number(maxAttempts) : null,
      time_limit_minutes: timeLimit ? Number(timeLimit) : null,
      available_from: fromLocalInput(openAt),
      available_until: fromLocalInput(closeAt),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E9E7] mb-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#26332F]">
            แก้ไขแบบทดสอบ
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7773] hover:text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
          >
            <LuX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* ชื่อแบบทดสอบ */}
          <div>
            <label className="block text-xs font-bold text-[#26332F] mb-1">
              ชื่อแบบทดสอบ *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ชื่อแบบทดสอบ"
              className="w-full rounded-xl border border-[#E5E9E7] px-4 py-2.5 text-sm outline-none focus:border-[#ABD1C6]"
            />
          </div>

          {/* ผูกกับบทเรียน (แบบทดสอบท้ายบท) */}
          <LessonSelect courseId={quiz.course_id} value={lessonId} onChange={setLessonId} />

          {/* คำอธิบาย */}
          <div>
            <label className="block text-xs font-bold text-[#26332F] mb-1">
              คำอธิบายแบบทดสอบ
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="รายละเอียดคำอธิบายแบบทดสอบ..."
              className="w-full rounded-xl border border-[#E5E9E7] px-4 py-2.5 text-sm outline-none focus:border-[#ABD1C6]"
            />
          </div>

          {/* เกณฑ์คะแนนผ่าน & จำนวนครั้ง */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#26332F] mb-1">
                เกณฑ์ผ่าน (%) *
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                required
                value={passingScore}
                onChange={(e) => setPassingScore(e.target.value)}
                className="w-full rounded-xl border border-[#E5E9E7] px-3 py-2 text-sm outline-none focus:border-[#ABD1C6]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26332F] mb-1">
                จำนวนครั้งที่ทำได้
              </label>
              <input
                type="number"
                min="1"
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(e.target.value)}
                placeholder="ไม่จำกัด"
                className="w-full rounded-xl border border-[#E5E9E7] px-3 py-2 text-sm outline-none focus:border-[#ABD1C6]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26332F] mb-1">
                เวลาสอบ (นาที)
              </label>
              <input
                type="number"
                min="1"
                value={timeLimit}
                onChange={(e) => setTimeLimit(e.target.value)}
                placeholder="ไม่จำกัด"
                className="w-full rounded-xl border border-[#E5E9E7] px-3 py-2 text-sm outline-none focus:border-[#ABD1C6]"
              />
            </div>
          </div>

          {/* ช่วงเวลาเปิด/ปิดแบบทดสอบ */}
          <QuizScheduleFields from={openAt} until={closeAt} onFromChange={setOpenAt} onUntilChange={setCloseAt} />

          <FormErrors errors={formErrors} />

          <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E9E7]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#6B7773] hover:bg-[#FAFAFA] transition cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#26332F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#26332F]/90 disabled:opacity-50 transition cursor-pointer shadow-2xs"
            >
              {loading ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditQuizModal;
