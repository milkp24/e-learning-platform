/**
 * QuizzesMetricsSection Component
 * Displays summary cards for quiz counts, questions, criteria, and attempts.
 * Follows the Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function QuizzesMetricsSection({
  totalQuizzes = 0,
  totalQuestions = 0,
  avgPassingScore = 70,
  activeCoursesCount = 0,
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-4.5 shadow-2xs">
        <p className="text-xs font-bold text-[#6B7773]">แบบทดสอบทั้งหมด</p>
        <p className="text-2xl font-black text-[#26332F] mt-1 font-mono">
          {totalQuizzes} ชุด
        </p>
        <span className="text-[11px] font-semibold text-emerald-800">
          ครอบคลุม {activeCoursesCount} หลักสูตร
        </span>
      </div>

      <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-4.5 shadow-2xs">
        <p className="text-xs font-bold text-[#6B7773]">จำนวนข้อสอบรวม</p>
        <p className="text-2xl font-black text-[#26332F] mt-1 font-mono">
          {totalQuestions} ข้อ
        </p>
        <span className="text-[11px] font-semibold text-[#6B7773]">
          เฉลี่ย {totalQuizzes > 0 ? (totalQuestions / totalQuizzes).toFixed(1) : 0} ข้อ/ชุด
        </span>
      </div>

      <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-4.5 shadow-2xs">
        <p className="text-xs font-bold text-[#6B7773]">เกณฑ์ผ่านเฉลี่ย</p>
        <p className="text-2xl font-black text-[#26332F] mt-1 font-mono">
          {avgPassingScore.toFixed(0)}%
        </p>
        <span className="text-[11px] font-semibold text-emerald-800">
          เกณฑ์คะแนนเฉลี่ย
        </span>
      </div>

      <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-4.5 shadow-2xs">
        <p className="text-xs font-bold text-[#6B7773]">สถานะระบบข้อสอบ</p>
        <p className="text-2xl font-black text-emerald-800 mt-1">พร้อมใช้งาน</p>
        <span className="text-[11px] font-semibold text-emerald-800">
          ตรวจข้อสอบอัตโนมัติ
        </span>
      </div>
    </div>
  );
}

export default QuizzesMetricsSection;
