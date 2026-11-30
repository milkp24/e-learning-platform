import { useEffect, useState } from "react";
import { classroomService } from "../../../../services/classroomService";

/**
 * LessonSelect — เลือกบทเรียนที่แบบทดสอบผูกอยู่ (แบบทดสอบท้ายบท, Phase 2 ข้อ 15)
 * โหลดบทเรียนของคอร์สที่เลือก ถ้าไม่เลือกบท แบบทดสอบจะเป็นของทั้งคอร์ส
 */
function LessonSelect({ courseId, value, onChange }) {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!courseId) {
      setLessons([]);
      return undefined;
    }
    setLoading(true);
    classroomService
      .getLessons(courseId)
      .then((data) => {
        if (!cancelled) setLessons(data.lessons || []);
      })
      .catch(() => {
        if (!cancelled) setLessons([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  return (
    <div>
      <label className="block text-xs font-bold text-[#26332F] mb-1">
        แบบทดสอบท้ายบทของ
      </label>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={!courseId || loading}
        className="w-full rounded-xl border border-[#E5E9E7] px-4 py-2.5 text-sm outline-none focus:border-[#ABD1C6] cursor-pointer bg-white disabled:bg-[#FAFAFA] disabled:cursor-not-allowed"
      >
        <option value="">
          {!courseId ? "-- เลือกคอร์สก่อน --" : loading ? "กำลังโหลดบทเรียน..." : "ไม่ผูกกับบทเรียน (แบบทดสอบของทั้งคอร์ส)"}
        </option>
        {lessons.map((l) => (
          <option key={l.lesson_id} value={l.lesson_id}>
            {l.sequence_no ? `บทที่ ${l.sequence_no}: ` : ""}
            {l.title}
          </option>
        ))}
      </select>
      <p className="mt-1 text-[11px] text-[#6B7773]">
        ผู้เรียนจะเปิดแบบทดสอบได้เมื่อเรียนถึงบทนี้แล้ว
      </p>
    </div>
  );
}

export default LessonSelect;
