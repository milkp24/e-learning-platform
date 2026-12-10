/**
 * QuizzesMetricsSection Component
 * การ์ดสรุปจากข้อมูลจริงของรายการแบบทดสอบ (ไม่มีค่าตั้งต้นสมมติ)
 * - โหลดไม่สำเร็จ: แสดง "—" ทุกการ์ด ไม่แสดงตัวเลขที่อาจเข้าใจผิด
 * Follows the Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function Card({ title, value, note, tone = "text-[#26332F]", noteTone = "text-[#6B7773]" }) {
  return (
    <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-4.5 shadow-2xs">
      <p className="text-xs font-bold text-[#6B7773]">{title}</p>
      <p className={`text-2xl font-black mt-1 font-mono ${tone}`}>{value}</p>
      <span className={`text-[11px] font-semibold ${noteTone}`}>{note}</span>
    </div>
  );
}

function QuizzesMetricsSection({
  totalQuizzes = 0,
  totalQuestions = 0,
  avgPassingScore = null,
  activeCoursesCount = 0,
  totalSubmissions = 0,
  totalPassed = 0,
  totalLearners = 0,
  unavailable = false,
}) {
  const dash = "—";
  // ผ่าน = จำนวนผู้เรียน (ไม่ซ้ำคน) ที่ผ่านอย่างน้อย 1 ชุด หารด้วยจำนวนผู้เรียนไม่ซ้ำคน
  const passRate = totalLearners > 0 ? Math.round((totalPassed * 100) / totalLearners) : null;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Card
        title="แบบทดสอบทั้งหมด"
        value={unavailable ? dash : `${totalQuizzes} ชุด`}
        note={unavailable ? "โหลดข้อมูลไม่สำเร็จ" : `ครอบคลุม ${activeCoursesCount} หลักสูตร`}
        noteTone={unavailable ? "text-rose-700" : "text-emerald-800"}
      />
      <Card
        title="จำนวนข้อสอบรวม"
        value={unavailable ? dash : `${totalQuestions} ข้อ`}
        note={
          unavailable || totalQuizzes === 0
            ? "เฉลี่ยต่อชุด —"
            : `เฉลี่ย ${(totalQuestions / totalQuizzes).toFixed(1)} ข้อ/ชุด`
        }
      />
      <Card
        title="เกณฑ์ผ่านเฉลี่ย"
        value={unavailable || avgPassingScore == null ? dash : `${avgPassingScore.toFixed(0)}%`}
        note="ค่าเฉลี่ยคะแนนขั้นต่ำที่ตั้งไว้"
      />
      <Card
        title="ส่งแบบทดสอบแล้ว"
        value={unavailable ? dash : `${totalSubmissions} ครั้ง`}
        note={passRate == null ? "ยังไม่มีผู้ส่ง" : `ผู้เรียน ${totalLearners} คน · ผ่านอย่างน้อย 1 ชุด ${totalPassed} คน (${passRate}%)`}
        noteTone={passRate == null ? "text-[#6B7773]" : "text-emerald-800"}
      />
    </div>
  );
}

export default QuizzesMetricsSection;
