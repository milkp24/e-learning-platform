import { DailyTrendChart } from "../../../../features/reports";
import StatCard from "./StatCard";

/**
 * LearningActivitySection Component
 * Domain 5: กิจกรรมการเรียนรู้และการประเมินผล (Learning & Assessment Activity)
 *
 * ข้อมูลจริงจาก /admin/dashboard/superadmin-stats -> learningActivity
 * (LessonProgress / QuizAttempt / QuizResult / ExerciseAttempt) นับเฉพาะผู้เรียนตามบทบาทหลัก
 * - ผู้เรียนที่มีกิจกรรมใน 30 วัน, ยอดลงทะเบียน, บทเรียนที่เรียนจบ, การส่งแบบทดสอบ
 * - ผลแบบทดสอบ: อัตราผ่าน คะแนนเฉลี่ย / การส่งแบบฝึกหัด
 * - กราฟรายวัน 14 วันล่าสุด
 */
const LEARNING_METRICS = [
  { key: "lessonsCompleted", label: "บทเรียนที่เรียนจบ", unit: "บท" },
  { key: "quizzesSubmitted", label: "ส่งแบบทดสอบ", unit: "ครั้ง" },
  { key: "exercisesSubmitted", label: "ส่งแบบฝึกหัด", unit: "ครั้ง" },
];

const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString());

function LearningActivitySection({ stats }) {
  const la = stats.learningActivity;
  const activePct =
    la && la.totalStudents > 0 ? ((la.activeLearners30d / la.totalStudents) * 100).toFixed(1) : null;

  return (
    <section className="space-y-4">
      {/* Domain Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-[#E5E9E7] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-600" />
            <h2 className="text-lg sm:text-xl font-black text-[#26332F] tracking-tight">
              สถิติกิจกรรมการเรียนรู้
            </h2>
          </div>
          <p className="text-xs text-[#6B7773] mt-0.5 ml-4.5">
            ความก้าวหน้าและผลการทดสอบของผู้เรียน (นับเฉพาะบัญชีที่บทบาทหลักคือผู้เรียน)
          </p>
        </div>
        <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/50 px-2.5 py-1 rounded-full self-start sm:self-auto ml-4.5 sm:ml-0">
          กิจกรรมผู้เรียน
        </span>
      </div>

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="ผู้เรียนที่มีกิจกรรม"
          value={la ? fmt(la.activeLearners30d) : null}
          subtitle={
            activePct != null
              ? `30 วันล่าสุด · ${activePct}% ของผู้เรียน ${fmt(la.totalStudents)} คน`
              : "ผู้เรียนที่มีกิจกรรมใน 30 วันล่าสุด"
          }
          domain="green"
          iconType="activity"
        />
        <StatCard
          title="ยอดลงทะเบียนเรียน"
          value={fmt(stats.courseEnrollments)}
          subtitle="ยอดการลงทะเบียนเรียนทั้งหมด"
          domain="teal"
          iconType="student"
        />
        <StatCard
          title="บทเรียนที่เรียนจบ"
          value={la ? fmt(la.lessonsCompleted) : null}
          subtitle="กดปุ่ม “เรียนจบแล้ว” ครบ (สะสม)"
          domain="jade"
          iconType="check"
        />
        <StatCard
          title="การทำแบบทดสอบ"
          value={la ? fmt(la.quizAttemptsSubmitted) : null}
          subtitle="ครั้งที่ทำเสร็จ (สะสม) รวมครั้งที่หมดเวลาโดยไม่มีคะแนน"
          domain="darkJade"
          iconType="book"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* กราฟรายวัน */}
        <div className="lg:col-span-8">
          <DailyTrendChart
            series={la?.trend || []}
            isLoading={!la}
            title={`กิจกรรมการเรียนรู้ ${la?.trendDays || 14} วันล่าสุด`}
            defaultMetric="lessonsCompleted"
            metrics={LEARNING_METRICS}
          />
        </div>

        {/* ผลการทดสอบ */}
        <div className="lg:col-span-4 rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-2xs space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#26332F]">ผลการทดสอบและแบบฝึกหัด</h3>
            <p className="text-xs text-[#6B7773] mt-0.5">สะสมตั้งแต่เริ่มใช้ระบบ</p>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#6B7773]">อัตราผ่านแบบทดสอบ</span>
              <span className="text-xl font-black text-[#004643]">
                {la?.quizPassRate != null ? `${la.quizPassRate}%` : "—"}
              </span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#004643] transition-all duration-500"
                style={{ width: `${la?.quizPassRate || 0}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-[#6B7773]">
              ผ่าน {fmt(la?.quizPassedCount ?? 0)} จาก {fmt(la?.quizResultsCount ?? 0)} ครั้งที่มีผลคะแนน
            </p>
          </div>

          <dl className="divide-y divide-[#E5E9E7] text-sm">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#6B7773]">คะแนนเฉลี่ยแบบทดสอบ</dt>
              <dd className="font-bold text-[#26332F]">{la?.avgQuizScore != null ? `${la.avgQuizScore}%` : "—"}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#6B7773]">ส่งแบบฝึกหัด</dt>
              <dd className="font-bold text-[#26332F]">{fmt(la?.exerciseAttemptsSubmitted ?? 0)} ครั้ง</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#6B7773]">แบบทดสอบในระบบ</dt>
              <dd className="font-bold text-[#26332F]">{fmt(stats.totalQuizzes ?? 0)} ชุด</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[#6B7773]">แบบฝึกหัดในระบบ</dt>
              <dd className="font-bold text-[#26332F]">{fmt(stats.totalExercises ?? 0)} ชุด</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

export default LearningActivitySection;
