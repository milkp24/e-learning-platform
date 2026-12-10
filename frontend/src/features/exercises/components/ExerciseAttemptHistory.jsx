import { LuHistory, LuTrophy, LuClock, LuEye, LuCircleCheck, LuCircleX, LuTimerOff } from "react-icons/lu";

// ======================================================
// ExerciseAttemptHistory — ประวัติการทำแบบฝึกหัดของผู้เรียน (เห็นเฉพาะของตัวเอง)
// - สรุป: คะแนนสูงสุด / ครั้งล่าสุด / ทำไปแล้วกี่ครั้ง
// - ตารางทุกครั้งที่ส่ง กด "ดูคำตอบ" เพื่อทบทวนคำตอบ เฉลย และคำอธิบายของครั้งนั้น
// ไม่แสดงข้อมูลหรือค่าเฉลี่ยของผู้เรียนคนอื่น
// ======================================================

const DONE_STATUSES = ["completed", "submitted", "expired"];

/** ครั้งที่ส่งแล้ว เรียงจากครั้งแรก → ล่าสุด พร้อมลำดับครั้งที่ */
export function finishedAttempts(attempts = []) {
  return attempts
    .filter((a) => DONE_STATUSES.includes(a.status))
    .sort((a, b) => String(a.submitted_at || a.started_at).localeCompare(String(b.submitted_at || b.started_at)))
    .map((a, i) => ({ ...a, no: i + 1 }));
}

/** แปลง attempt จาก API ให้อยู่ในรูปแบบเดียวกับผลที่ได้ตอนกดส่ง (ใช้กับส่วนทบทวนคำตอบ) */
export function attemptToResult(att, totalScore) {
  const fb = att.feedback_data || {};
  return {
    attempt_id: att.attempt_id,
    score: att.score ?? 0,
    total_score: totalScore,
    percentage: fb.percentage ?? (totalScore ? Math.round(((att.score || 0) / totalScore) * 10000) / 100 : 0),
    is_passed: Boolean(fb.is_passed),
    is_expired: Boolean(fb.is_expired) || att.status === "expired",
    xp_earned: att.xp_earned || 0,
    time_spent: att.time_spent || 0,
    activity_feedback: fb.activity_feedback || {},
    checklist_scores: fb.checklist_scores || {},
    answers_data: att.answers_data || {},
    submitted_at: att.submitted_at,
  };
}

const fmtDate = (iso) =>
  iso
    ? new Date(iso).toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "-";

const fmtTime = (sec) => {
  const s = Number(sec || 0);
  if (s < 60) return `${s} วินาที`;
  return `${Math.floor(s / 60)} นาที ${s % 60} วินาที`;
};

function ExerciseAttemptHistory({ attempts = [], totalScore = 100, maxAttempts = null, selectedId = null, onSelect }) {
  const rows = finishedAttempts(attempts);
  if (rows.length === 0) return null;

  const best = rows.reduce((m, a) => (Number(a.score || 0) > Number(m.score || 0) ? a : m), rows[0]);
  const latest = rows[rows.length - 1];
  const pct = (score) => (totalScore ? Math.round((Number(score || 0) / totalScore) * 1000) / 10 : 0);

  return (
    <section aria-label="ประวัติการทำแบบฝึกหัด" className="rounded-3xl border border-[#E5E9E7] bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-2 border-b border-[#E5E9E7] pb-3">
        <LuHistory className="h-5 w-5 text-[#004643]" aria-hidden="true" />
        <h3 className="text-base font-bold text-[#26332F]">ประวัติการทำแบบฝึกหัดของฉัน</h3>
      </div>

      {/* สรุป */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-800">
            <LuTrophy className="h-3.5 w-3.5" aria-hidden="true" /> คะแนนสูงสุด
          </span>
          <div className="mt-1 font-mono text-lg font-black text-emerald-900">
            {Number(best.score || 0)} / {totalScore}
          </div>
          <span className="text-[11px] text-emerald-800">ครั้งที่ {best.no}</span>
        </div>
        <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3">
          <span className="text-[11px] font-bold text-[#6B7773]">คะแนนครั้งล่าสุด</span>
          <div className="mt-1 font-mono text-lg font-black text-[#26332F]">
            {Number(latest.score || 0)} / {totalScore}
          </div>
          <span className="text-[11px] text-[#6B7773]">ครั้งที่ {latest.no}</span>
        </div>
        <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3">
          <span className="text-[11px] font-bold text-[#6B7773]">ทำไปแล้ว</span>
          <div className="mt-1 font-mono text-lg font-black text-[#26332F]">
            {rows.length}
            {maxAttempts ? ` / ${maxAttempts}` : ""} ครั้ง
          </div>
          <span className="text-[11px] text-[#6B7773]">XP ได้ครั้งแรกที่ผ่านเกณฑ์เท่านั้น</span>
        </div>
      </div>

      {/* ตารางทุกครั้ง */}
      <div className="overflow-x-auto rounded-2xl border border-[#E5E9E7]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAFAFA] text-[#6B7773]">
            <tr>
              <th scope="col" className="px-3 py-2 font-bold">ครั้งที่</th>
              <th scope="col" className="px-3 py-2 font-bold">ส่งเมื่อ</th>
              <th scope="col" className="px-3 py-2 font-bold">คะแนน</th>
              <th scope="col" className="px-3 py-2 font-bold">ผล</th>
              <th scope="col" className="px-3 py-2 font-bold">เวลาที่ใช้</th>
              <th scope="col" className="px-3 py-2 font-bold text-right">
                <span className="sr-only">ดูคำตอบ</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9E7]">
            {[...rows].reverse().map((a) => {
              const passed = Boolean(a.feedback_data?.is_passed);
              const expired = a.status === "expired" || a.feedback_data?.is_expired;
              const isSelected = String(selectedId) === String(a.attempt_id);
              return (
                <tr key={a.attempt_id} className={isSelected ? "bg-[#ABD1C6]/15" : ""}>
                  <td className="px-3 py-2 font-mono font-bold text-[#26332F]">{a.no}</td>
                  <td className="px-3 py-2 text-[#6B7773]">{fmtDate(a.submitted_at)}</td>
                  <td className="px-3 py-2 font-mono text-[#26332F]">
                    {Number(a.score || 0)} <span className="text-[#6B7773]">({pct(a.score)}%)</span>
                  </td>
                  <td className="px-3 py-2">
                    {expired ? (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                        <LuTimerOff className="h-3.5 w-3.5" aria-hidden="true" /> หมดเวลา
                      </span>
                    ) : passed ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <LuCircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> ผ่าน
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                        <LuCircleX className="h-3.5 w-3.5" aria-hidden="true" /> ไม่ผ่าน
                      </span>
                    )}
                    {a.xp_earned > 0 && <span className="ml-1.5 font-bold text-amber-800">+{a.xp_earned} XP</span>}
                  </td>
                  <td className="px-3 py-2 text-[#6B7773]">
                    <span className="inline-flex items-center gap-1">
                      <LuClock className="h-3.5 w-3.5" aria-hidden="true" /> {fmtTime(a.time_spent)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {isSelected ? (
                      <span className="text-[11px] font-bold text-[#004643]">กำลังแสดงด้านล่าง</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelect?.(a)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E7] bg-white px-2.5 py-1 text-[11px] font-bold text-[#26332F] hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        <LuEye className="h-3.5 w-3.5" aria-hidden="true" /> ดูคำตอบ
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default ExerciseAttemptHistory;
