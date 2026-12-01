import { LuSearch } from "react-icons/lu";

/**
 * QuizzesFilters — ค้นหาและกรองแบบทดสอบตามหลักสูตรและช่วงเปิดทำ (Phase 2 1.2)
 */
function QuizzesFilters({ search, onSearchChange, courseId = "all", onCourseChange, courses = [], availability = "all", onAvailabilityChange }) {
  const select = "rounded-xl border border-[#E5E9E7] bg-white px-3 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none cursor-pointer";
  return (
    <div className="flex flex-col gap-3 rounded-[16px] border border-[#E5E9E7] bg-white p-4 sm:flex-row sm:items-center sm:p-5 shadow-2xs">
      <div className="relative w-full">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
          <LuSearch className="h-4 w-4 text-[#6B7773]" aria-hidden="true" />
        </span>
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="ค้นหาชื่อแบบทดสอบ หลักสูตร หรือบทเรียน..."
          className="w-full rounded-xl border border-[#E5E9E7] bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm text-[#26332F] placeholder-[#6B7773]/70 focus:border-[#ABD1C6] focus:outline-none transition shadow-2xs"
        />
      </div>
      <select value={courseId} onChange={(e) => onCourseChange?.(e.target.value)} className={select} aria-label="กรองตามหลักสูตร">
        <option value="all">ทุกหลักสูตร</option>
        {courses.map((c) => (
          <option key={c.classroom_id} value={c.classroom_id}>{c.title}</option>
        ))}
      </select>
      <select value={availability} onChange={(e) => onAvailabilityChange?.(e.target.value)} className={select} aria-label="กรองตามช่วงเปิดทำ">
        <option value="all">ทุกสถานะ</option>
        <option value="open">เปิดให้ทำ</option>
        <option value="not_yet_open">ยังไม่เปิด</option>
        <option value="closed">ปิดแล้ว</option>
      </select>
    </div>
  );
}

export default QuizzesFilters;
