import { Link } from "react-router-dom";

// ======================================================
// CourseManageTabs — แถบแท็บของคอร์สสำหรับผู้สอนเจ้าของคอร์ส / Admin (Mockup หน้า 4)
// ใช้ร่วมกันทุกหน้าของคอร์ส เพื่อสลับหน้าแล้วแถบแท็บยังอยู่ที่เดิม:
//   detail   → /classrooms/:id                 (ClassroomDetail)
//   lessons  → /classrooms/:id/manage          (CourseContentManager)
//   schools  → /classrooms/:id/access          (CourseAccess)
//   learners → /classrooms/:id/access?tab=learners
//   progress → /classrooms/:id/progress         (CourseProgress, Phase 2 ข้อ 18–19)
// ======================================================

export const COURSE_TAB_KEYS = ["detail", "lessons", "schools", "learners", "progress"];

const tabs = (id) => [
  { key: "detail", label: "รายละเอียดคอร์ส", to: `/classrooms/${id}` },
  { key: "lessons", label: "บทเรียน", to: `/classrooms/${id}/manage` },
  { key: "schools", label: "สิทธิ์โรงเรียน", to: `/classrooms/${id}/access` },
  { key: "learners", label: "ผู้เรียน (รายบุคคล)", to: `/classrooms/${id}/access?tab=learners` },
  { key: "progress", label: "ความก้าวหน้า & คะแนน", to: `/classrooms/${id}/progress` },
];

function CourseManageTabs({ classroomId, active, className = "" }) {
  if (!classroomId) return null;
  return (
    <nav aria-label="เมนูจัดการคอร์ส" className={`flex gap-1 overflow-x-auto border-b border-[#E5E9E7] ${className}`}>
      {tabs(classroomId).map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            to={t.to}
            aria-current={on ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm transition ${
              on
                ? "border-[#004643] font-bold text-[#004643]"
                : "border-transparent text-[#6B7773] hover:text-[#26332F]"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default CourseManageTabs;
