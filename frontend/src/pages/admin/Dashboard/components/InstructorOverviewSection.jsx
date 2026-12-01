import { LuCheck } from "react-icons/lu";
import StatCard from "./StatCard";

/**
 * InstructorOverviewSection Component
 * Domain 3: ภาพรวมผู้สอนและการจัดการเรียนการสอน (Instructor)
 *
 * Rule: 1 Chart = 1 Domain = 1 Topic
 * Summary:
 * - Total Instructors (ผู้สอนทั้งหมด)
 * - Active Instructors (ผู้สอนที่พร้อมใช้งาน)
 * - Instructors with Courses (ผู้สอนที่มีคอร์สสอน)
 *
 * Performance / Activity:
 * - Marked explicitly as "Coming Soon" with explanatory UI container
 * - Zero fake numbers, zero made-up metrics
 */
function InstructorOverviewSection({ stats }) {
  return (
    <section className="space-y-4">
      {/* Domain Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-[#E5E9E7] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#64748B]" />
            <h2 className="text-lg sm:text-xl font-black text-[#26332F] tracking-tight">
              สถิติอาจารย์และผู้สอน
            </h2>
          </div>
          <p className="text-xs text-[#6B7773] mt-0.5 ml-4.5">
            ภาพรวมอาจารย์ผู้สอนและการจัดการรายวิชา
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200/60 px-2.5 py-1 rounded-full self-start sm:self-auto ml-4.5 sm:ml-0">
          การจัดการผู้สอน
        </span>
      </div>

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="ผู้สอนทั้งหมด"
          value={stats.totalInstructors}
          subtitle="ผู้สอนทั้งหมดในระบบ"
          domain="slate"
          iconType="instructors"
        />
        <StatCard
          title="ผู้สอนที่พร้อมใช้งาน"
          value={stats.activeInstructors}
          subtitle="บัญชีผู้สอนที่สถานะปกติ"
          domain="teal"
          iconType="check"
        />
        <StatCard
          title="ผู้สอนที่มีคอร์สในระบบ"
          value={stats.instructorsWithCourses}
          subtitle="เป็นเจ้าของคอร์สอย่างน้อย 1 คอร์ส"
          domain="jade"
          iconType="courses"
        />
      </div>

      <p className="text-xs text-[#6B7773] flex items-center gap-1.5">
        <LuCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
        นับเฉพาะบัญชีที่บทบาทหลักคือผู้สอน (บัญชีที่เป็น Admin ด้วยนับในกลุ่มผู้ดูแลระบบ) ตรงกับสถิติผู้ใช้งานด้านบน
      </p>
    </section>
  );
}

export default InstructorOverviewSection;
