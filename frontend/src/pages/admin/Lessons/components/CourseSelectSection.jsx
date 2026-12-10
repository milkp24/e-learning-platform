import { useMemo, useState } from "react";
import { LuSearch } from "react-icons/lu";

/**
 * CourseSelectSection Component
 * เลือกคอร์สที่จะจัดการบทเรียน: ค้นหาชื่อคอร์สหรือชื่อผู้สอน กรองตามสถานะด้วยปุ่มแยก และแบ่งกลุ่มตามสถานะคอร์ส
 * (หน้านี้ทำงานกับคอร์สทีละคอร์ส จึงไม่ใช้ตัวกรองเต็มรูปแบบของหน้ารายการคอร์ส)
 */
export const COURSE_STATUS = {
  active: { label: "เผยแพร่แล้ว", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  pending: { label: "รอตรวจ", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  draft: { label: "ฉบับร่าง", tone: "bg-slate-50 text-slate-700 border-slate-200" },
  archived: { label: "เก็บถาวร", tone: "bg-slate-100 text-slate-600 border-slate-300" },
};
const STATUS_ORDER = ["active", "pending", "draft", "archived"];

const courseId = (c) => c.classroom_id || c.id;
const statusOf = (c) => {
  const s = c.status === "inactive" ? "archived" : c.status;
  return STATUS_ORDER.includes(s) ? s : "other";
};
const ownerName = (c) => c.instructor_name || c.instructor_email || "";

function CourseSelectSection({
  courses,
  selectedCourseId,
  onSelectCourse,
  loadingCourses,
  lessonCount,
  selectedCourse,
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // คอร์สที่ตรงกับคำค้น (ใช้นับจำนวนบนปุ่มสถานะ)
  const queryMatched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter(
      (c) => !q || c.title?.toLowerCase().includes(q) || ownerName(c).toLowerCase().includes(q)
    );
  }, [courses, query]);

  const statusCounts = useMemo(() => {
    const counts = { all: queryMatched.length };
    queryMatched.forEach((c) => {
      const s = statusOf(c);
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [queryMatched]);

  const inFilter = (c) => statusFilter === "all" || statusOf(c) === statusFilter;

  const groups = useMemo(() => {
    // คอร์สที่เลือกอยู่แสดงในรายการเสมอ เพื่อให้ช่องเลือกไม่ว่าง
    const filtered = courses.filter(
      (c) => (queryMatched.includes(c) && inFilter(c)) || courseId(c) === selectedCourseId
    );
    const known = STATUS_ORDER.map((s) => ({
      status: s,
      label: COURSE_STATUS[s].label,
      items: filtered.filter((c) => statusOf(c) === s),
    }));
    const others = filtered.filter((c) => statusOf(c) === "other");
    if (others.length) known.push({ status: "other", label: "อื่น ๆ", items: others });
    return known
      .filter((g) => g.items.length)
      .map((g) => ({ ...g, items: [...g.items].sort((a, b) => (a.title || "").localeCompare(b.title || "", "th")) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, queryMatched, statusFilter, selectedCourseId]);

  const matchCount = queryMatched.filter(inFilter).length;

  // เปลี่ยนสถานะ: ถ้าคอร์สที่เลือกอยู่ไม่อยู่ในสถานะนั้น เลือกคอร์สแรกของสถานะนั้นให้อัตโนมัติ
  const handleStatusChange = (next) => {
    setStatusFilter(next);
    const pool = queryMatched
      .filter((c) => next === "all" || statusOf(c) === next)
      .sort((a, b) => (a.title || "").localeCompare(b.title || "", "th"));
    if (pool.length && !pool.some((c) => courseId(c) === selectedCourseId)) {
      onSelectCourse(courseId(pool[0]));
    }
  };

  const statusButtons = [
    { key: "all", label: "ทั้งหมด" },
    ...STATUS_ORDER.map((st) => ({ key: st, label: COURSE_STATUS[st].label })),
  ];
  const selectedStatus = selectedCourse
    ? COURSE_STATUS[selectedCourse.status === "inactive" ? "archived" : selectedCourse.status]
    : null;

  return (
    <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs space-y-3">
      <label htmlFor="lesson-course-select" className="block text-xs font-bold text-[#26332F]">
        เลือกหลักสูตรที่ต้องการจัดการ
      </label>

      {loadingCourses ? (
        <div className="text-xs text-[#6B7773]">กำลังโหลดหลักสูตร...</div>
      ) : courses.length === 0 ? (
        <div className="text-xs text-[#6B7773]">ยังไม่มีหลักสูตรในระบบ</div>
      ) : (
        <>
        {/* ตัวกรองสถานะคอร์ส แยกออกมาเป็นปุ่ม พร้อมจำนวนคอร์สในแต่ละสถานะ */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="กรองตามสถานะคอร์ส">
          {statusButtons.map((b) => {
            const active = statusFilter === b.key;
            const count = statusCounts[b.key] || 0;
            return (
              <button
                key={b.key}
                type="button"
                onClick={() => handleStatusChange(b.key)}
                aria-pressed={active}
                disabled={!active && count === 0}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? "border-[#004643] bg-[#004643] text-white"
                    : "border-[#E5E9E7] bg-white text-[#26332F] hover:border-[#ABD1C6]"
                }`}
              >
                {b.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="relative w-full lg:max-w-xs">
            <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7773]" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อคอร์สหรือผู้สอน"
              aria-label="ค้นหาหลักสูตร"
              className="w-full rounded-xl border border-[#E5E9E7] bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#ABD1C6]"
            />
          </div>

          <select
            id="lesson-course-select"
            value={selectedCourseId}
            onChange={(e) => onSelectCourse(e.target.value)}
            className="w-full lg:max-w-md rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3.5 py-2.5 text-sm font-semibold text-[#26332F] focus:border-[#ABD1C6] focus:outline-none transition cursor-pointer shadow-2xs"
          >
            {groups.map((g) => (
              <optgroup key={g.status} label={`${g.label} (${g.items.length})`}>
                {g.items.map((c) => (
                  <option key={courseId(c)} value={courseId(c)}>
                    {c.title}{ownerName(c) ? ` — ${ownerName(c)}` : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {(query || statusFilter !== "all") && (
            <span className="text-xs text-[#6B7773] shrink-0">
              พบ {matchCount} คอร์ส
            </span>
          )}
        </div>
        </>
      )}

      {selectedCourse && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7773]">
          {selectedStatus && (
            <span className={`rounded-md border px-2 py-0.5 font-bold ${selectedStatus.tone}`}>
              {selectedStatus.label}
            </span>
          )}
          <span>
            มีทั้งหมด <strong className="text-[#26332F]">{lessonCount}</strong> บทเรียนในคอร์สนี้
          </span>
          {ownerName(selectedCourse) && <span>· ผู้สอน {ownerName(selectedCourse)}</span>}
        </div>
      )}
    </div>
  );
}

export default CourseSelectSection;
