import {
  LuAward,
  LuCircleCheck as LuCheckCircle2,
  LuCircleX as LuXCircle,
  LuClock,
  LuRotateCcw,
  LuArrowLeft,
  LuSparkles,
  LuLayers,
  LuListChecks,
} from "react-icons/lu";

/**
 * ExerciseResultCard Component
 * แสดงสรุปผลการประเมินแบบฝึกหัดจาก Backend อย่างแม่นยำ
 * - คะแนนที่ได้ / คะแนนเต็ม / เปอร์เซ็นต์
 * - ผลผ่าน / ไม่ผ่าน (เกณฑ์ 50% และไม่หมดเวลา)
 * - XP ที่ได้รับ (Single-time Award)
 * - เวลาที่ใช้ (time_spent)
 * - สัดส่วนคะแนน Activity และ Checklist
 * ปฏิบัติตาม Jade Design System และไม่ Hardcode ตัวเลข
 */
function ExerciseResultCard({
  result,
  exercise,
  remainingAttempts = null,
  onRetake,
  onBack,
}) {
  if (!result) return null;

  const score = Number(result.score) || 0;
  const totalScore = Number(result.total_score || exercise?.total_score) || 100;
  const feedbackData = result.feedback_data || {};
  const isPassed =
    result.is_passed !== undefined
      ? Boolean(result.is_passed)
      : Boolean(feedbackData.is_passed);
  const isExpired =
    result.is_expired !== undefined
      ? Boolean(result.is_expired)
      : Boolean(feedbackData.is_expired);
  const percentage =
    result.percentage !== undefined && result.percentage !== null
      ? Number(result.percentage)
      : feedbackData.percentage !== undefined && feedbackData.percentage !== null
      ? Number(feedbackData.percentage)
      : totalScore > 0
      ? Math.round((score / totalScore) * 100)
      : 100;
  const xpEarned = Number(result.xp_earned) || 0;
  const timeSpentSeconds = Number(result.time_spent) || 0;

  // Breakdown data
  const totalActivityScore =
    result.total_activity_score !== undefined
      ? result.total_activity_score
      : feedbackData.total_activity_score !== undefined
      ? feedbackData.total_activity_score
      : null;

  const totalChecklistScore =
    result.total_checklist_score !== undefined
      ? result.total_checklist_score
      : feedbackData.total_checklist_score !== undefined
      ? feedbackData.total_checklist_score
      : null;

  // แปลงวินาทีเป็นนาทีและวินาที
  const minutes = Math.floor(timeSpentSeconds / 60);
  const seconds = timeSpentSeconds % 60;
  const timeFormatted =
    minutes > 0 ? `${minutes} นาที ${seconds} วินาที` : `${seconds} วินาที`;

  // คำนวณสิทธิ์การทำซ้ำ
  const maxAttempts = exercise?.max_attempts;
  const canRetake =
    maxAttempts === null ||
    maxAttempts === undefined ||
    (remainingAttempts !== null && remainingAttempts > 0);

  return (
    <div className="rounded-3xl border border-[#E5E9E7] bg-white p-6 sm:p-8 shadow-sm space-y-6">
      {/* 1. Status Banner */}
      <div
        className={`rounded-2xl p-6 text-center space-y-3 border ${
          isPassed
            ? "border-emerald-200 bg-emerald-50/70"
            : "border-rose-200 bg-rose-50/70"
        }`}
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-xs">
          {isPassed ? (
            <LuCheckCircle2 className="h-10 w-10 text-emerald-600" />
          ) : (
            <LuXCircle className="h-10 w-10 text-rose-600" />
          )}
        </div>

        <div>
          <span
            className={`inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
              isPassed
                ? "bg-emerald-100 text-emerald-800"
                : "bg-rose-100 text-rose-800"
            }`}
          >
            {isPassed ? "ผ่านเกณฑ์การประเมิน" : isExpired ? "หมดเวลาทำแบบฝึกหัด" : "ยังไม่ผ่านเกณฑ์"}
          </span>
          <h2 className="mt-2 text-2xl font-black text-[#26332F]">
            {isPassed ? "ยอดเยี่ยมมาก! คุณทำแบบฝึกหัดสำเร็จ" : "พยายามอีกนิด ลองทบทวนเนื้อหาแล้วทำใหม่อีกครั้ง"}
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7773] max-w-md mx-auto mt-1">
            {isPassed
              ? "ความรู้และทักษะของคุณได้รับการบันทึกเข้าสู่ระบบเรียบร้อยแล้ว"
              : "เกณฑ์การผ่านคือ 50% ของคะแนนรวมทั้งหมด"}
          </p>
        </div>

        {/* XP Award Callout */}
        {xpEarned > 0 && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-[#ABD1C6]/30 border border-[#ABD1C6] px-5 py-2.5 text-sm font-bold text-[#004643] shadow-xs">
            <LuSparkles className="h-5 w-5 text-amber-500" />
            <span>คุณได้รับ +{xpEarned} XP เป็นรางวัลแห่งความพยายาม!</span>
          </div>
        )}
      </div>

      {/* 2. Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Score */}
        <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 text-center">
          <span className="text-xs font-bold text-[#6B7773]">คะแนนที่ได้รับ</span>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-black text-[#26332F]">
            {score}{" "}
            <span className="text-xs font-normal text-[#6B7773]">/ {totalScore}</span>
          </div>
          <span className="text-[11px] font-bold text-[#004643]">
            ({percentage}%)
          </span>
        </div>

        {/* Time Spent */}
        <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 text-center">
          <span className="text-xs font-bold text-[#6B7773]">เวลาที่ใช้</span>
          <div className="mt-1 font-mono text-base sm:text-lg font-bold text-[#26332F] flex items-center justify-center gap-1">
            <LuClock className="h-4 w-4 text-[#004643]" />
            <span>{timeFormatted}</span>
          </div>
          <span className="text-[11px] text-[#6B7773]">Server-verified</span>
        </div>

        {/* XP Reward */}
        <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 text-center">
          <span className="text-xs font-bold text-[#6B7773]">XP ที่ได้รับ</span>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-black text-amber-800 flex items-center justify-center gap-1">
            <LuAward className="h-5 w-5" />
            <span>+{xpEarned}</span>
          </div>
          <span className="text-[11px] text-[#6B7773]">จากทั้งหมด {exercise?.xp_reward || 0} XP</span>
        </div>

        {/* Remaining Attempts */}
        <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 text-center">
          <span className="text-xs font-bold text-[#6B7773]">สิทธิ์การทำ</span>
          <div className="mt-1 font-mono text-lg font-bold text-[#26332F]">
            {maxAttempts === null || maxAttempts === undefined
              ? "ไม่จำกัด"
              : remainingAttempts !== null
              ? `${remainingAttempts} ครั้งที่เหลือ`
              : `สูงสุด ${maxAttempts} ครั้ง`}
          </div>
          <span className="text-[11px] text-[#6B7773]">โควตาทำแบบฝึกหัด</span>
        </div>
      </div>

      {/* 3. Detailed Breakdown (Activities & Checklists) */}
      {(totalActivityScore !== null || totalChecklistScore !== null) && (
        <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B7773]">
            สรุปการกระจายคะแนน (Score Breakdown)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {totalActivityScore !== null && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAFAFA] border border-[#E5E9E7]/60">
                <div className="flex items-center gap-2">
                  <LuLayers className="h-4 w-4 text-[#004643]" />
                  <span className="font-bold text-[#26332F]">กิจกรรมเชิงโต้ตอบ (Activities)</span>
                </div>
                <span className="font-mono font-bold text-[#004643]">
                  {totalActivityScore} คะแนน
                </span>
              </div>
            )}

            {totalChecklistScore !== null && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAFAFA] border border-[#E5E9E7]/60">
                <div className="flex items-center gap-2">
                  <LuListChecks className="h-4 w-4 text-[#004643]" />
                  <span className="font-bold text-[#26332F]">รายการตรวจสอบ (Checklist)</span>
                </div>
                <span className="font-mono font-bold text-[#004643]">
                  {totalChecklistScore} คะแนน
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E9E7]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E5E9E7] bg-white px-5 py-2.5 text-xs sm:text-sm font-bold text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
        >
          <LuArrowLeft className="h-4 w-4" />
          <span>กลับสู่บทเรียน / คอร์สเรียน</span>
        </button>

        {canRetake && (
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex items-center gap-2 rounded-xl bg-[#ABD1C6] px-6 py-2.5 text-xs sm:text-sm font-bold text-[#26332F] hover:bg-[#9cc4b9] transition cursor-pointer shadow-2xs"
          >
            <LuRotateCcw className="h-4 w-4" />
            <span>ทำแบบฝึกหัดใหม่อีกครั้ง</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default ExerciseResultCard;
