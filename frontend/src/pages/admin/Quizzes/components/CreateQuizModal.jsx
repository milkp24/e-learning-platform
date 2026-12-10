import { useEffect, useState } from "react";
import { validateQuizForm, FormErrors } from "./quizFormValidation";
import { LuX } from "react-icons/lu";
import LessonSelect from "./LessonSelect";
import QuizScheduleFields from "./QuizScheduleFields";
import { fromLocalInput } from "../../../../features/quizzes/utils/availability";

/**
 * CreateQuizModal Component
 * ป๊อปอัปสำหรับสร้างแบบทดสอบใหม่
 * รองรับการกำหนด: ชื่อ, คอร์ส, เกณฑ์คะแนนผ่าน, จำนวนครั้งที่ทำได้, ระยะเวลา
 * ปฏิบัติตาม Jade Design System
 */
function CreateQuizModal({
  isOpen,
  onClose,
  courses = [],
  onSubmit,
  loading = false,
  // สร้างจากหน้าบทเรียน: ล็อกคอร์สและบทไว้ ไม่ต้องเลือกเอง
  initialCourseId = "",
  initialLessonId = "",
  contextLabel = "",
}) {
  const lockContext = Boolean(initialCourseId && initialLessonId);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(initialCourseId);
  const [lessonId, setLessonId] = useState(initialLessonId);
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

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const errors = validateQuizForm({
      title, courseId, requireCourse: !lockContext, passingScore, maxAttempts, timeLimit, openAt, closeAt,
    });
    setFormErrors(errors);
    if (errors.length > 0) return;

    onSubmit({
      title: title.trim(),
      course_id: courseId,
      lesson_id: lessonId || null,
      description: description.trim() || null,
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
            สร้างแบบทดสอบใหม่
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
              placeholder="เช่น แบบทดสอบวัดความรู้พื้นฐาน Python"
              className="w-full rounded-xl border border-[#E5E9E7] px-4 py-2.5 text-sm outline-none focus:border-[#ABD1C6]"
            />
          </div>

          {lockContext ? (
            <div className="rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/15 px-4 py-2.5 text-xs text-[#26332F]">
              <span className="font-bold">แบบทดสอบท้ายบทของ: </span>
              <span>{contextLabel || "บทเรียนนี้"}</span>
            </div>
          ) : (
            <>
            {/* เลือกคอร์สเรียน */}
            <div>
              <label className="block text-xs font-bold text-[#26332F] mb-1">
                คอร์สเรียนที่สังกัด *
              </label>
              <select
                required
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setLessonId("");
                }}
                className="w-full rounded-xl border border-[#E5E9E7] px-4 py-2.5 text-sm outline-none focus:border-[#ABD1C6] cursor-pointer bg-white"
              >
                <option value="">-- กรุณาเลือกคอร์สเรียน --</option>
                {courses.map((c) => (
                  <option key={c.classroom_id || c.id} value={c.classroom_id || c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            {/* ผูกกับบทเรียน (แบบทดสอบท้ายบท) */}
            <LessonSelect courseId={courseId} value={lessonId} onChange={setLessonId} />
            </>
          )}

          {/* คำอธิบาย */}
          <div>
            <label className="block text-xs font-bold text-[#26332F] mb-1">
              คำอธิบายแบบทดสอบ
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ระบุวัตถุประสงค์และข้อกำหนดเบื้องต้นของการสอบ..."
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
                placeholder="70"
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
              className="rounded-xl bg-[#ABD1C6] px-5 py-2.5 text-sm font-bold text-[#26332F] hover:bg-[#9bc3b7] disabled:opacity-50 transition cursor-pointer shadow-2xs"
            >
              {loading ? "กำลังสร้าง..." : "สร้างแบบทดสอบ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateQuizModal;
