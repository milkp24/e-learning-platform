import {
  LuCheck,
  LuX,
  LuRotateCcw,
  LuArrowLeft,
  LuTrophy,
  LuClock,
  LuCircleHelp,
  LuCircleCheck,
  LuCircleX,
  LuAward,
  LuSparkles,
  LuBookOpen,
} from "react-icons/lu";

/**
 * ExamResultCard Component
 * แสดงสรุปคะแนน ผลการประเมิน เกณฑ์ผ่าน และข้อมูลสถิติที่ครบถ้วน
 * - Score, Percentage
 * - Pass / Fail
 * - Correct / Wrong count
 * - Total questions
 * - Time used (เวลาที่ใช้ทำข้อสอบ)
 * - Attempt count (ครั้งที่ทำ)
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExamResultCard({
  result,
  canRetake = false,
  onRetake,
  onBackToCourse,
}) {
  const isPassed = Boolean(result.passed ?? result.is_passed);
  const score = result.score ?? 0;
  const totalScore = result.total_score ?? 0;
  const percentage = result.percentage ?? 0;
  const passingScore = result.passing_score ?? 70;
  const remainingAttempts = result.remaining_attempts;
  const maxAttempts = result.max_attempts;

  // ข้อมูลสถิติเพิ่มเติม (Unified Metrics)
  const reviews = result.reviews || [];
  const correctCount =
    result.correct_count ?? reviews.filter((r) => r.is_correct).length;
  const wrongCount =
    result.wrong_count ?? reviews.filter((r) => !r.is_correct).length;
  const totalQuestions =
    result.total_questions ?? (reviews.length > 0 ? reviews.length : null);

  // คำนวณเวลาที่ใช้ (Time Used)
  const timeSpentSecs = result.time_used ?? result.time_spent;
  const formatTimeSpent = (secs) => {
    if (secs === null || secs === undefined) return null;
    const s = Math.max(0, parseInt(secs, 10));
    const mins = Math.floor(s / 60);
    const remainingSecs = s % 60;
    if (mins > 0) {
      return `${mins} นาที ${remainingSecs} วินาที`;
    }
    return `${remainingSecs} วินาที`;
  };

  const attemptNumber = result.attempt_number ?? result.attempts_count;

  return (
    <div className="rounded-3xl border border-[#E5E9E7] bg-white p-6 sm:p-8 shadow-sm text-center">
      {/* ไอคอนสถานะ */}
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl shadow-xs transition-transform">
        {isPassed ? (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 border border-emerald-200">
            <LuTrophy className="h-8 w-8" aria-hidden="true" />
          </div>
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-800 border border-rose-200">
            <LuX className="h-8 w-8" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* ป้ายผลลัพธ์ ผ่าน / ไม่ผ่าน */}
      <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold shadow-2xs mb-3">
        {isPassed ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-xs sm:text-sm font-bold text-emerald-800">
            <LuCheck className="h-4 w-4" aria-hidden="true" />
            ผ่านเกณฑ์การทดสอบ
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3.5 py-1 text-xs sm:text-sm font-bold text-rose-800">
            <LuX className="h-4 w-4" aria-hidden="true" />
            ยังไม่ผ่านเกณฑ์การทดสอบ
          </span>
        )}
      </div>

      {/* คะแนนรวมและเปอร์เซ็นต์ */}
      <div className="mt-2 mb-4">
        <div className="text-4xl sm:text-5xl font-black text-[#26332F] font-mono tracking-tight">
          {percentage.toFixed(1)}%
        </div>
        <p className="mt-1 text-sm font-semibold text-[#6B7773]">
          ได้ {score} จากคะแนนเต็ม {totalScore} คะแนน
        </p>
      </div>

      {/* คำอธิบาย Feedback */}
      {result.feedback && (
        <div className="mx-auto max-w-md rounded-2xl bg-[#FAFAFA] border border-[#E5E9E7] p-4 text-xs sm:text-sm text-[#26332F] leading-relaxed mb-6">
          {result.feedback}
        </div>
      )}

      {/* ตารางสถิติความละเอียดสูง (Metrics Grid) */}
      <div className="mx-auto max-w-xl grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6 text-left">
        {/* ข้อที่ตอบถูก */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <div className="flex items-center gap-1.5 text-emerald-800 mb-1">
            <LuCircleCheck className="h-4 w-4" aria-hidden="true" />
            <span className="text-[11px] font-bold">ตอบถูก</span>
          </div>
          <span className="text-lg font-black text-emerald-900 font-mono">
            {correctCount}
            {totalQuestions ? (
              <span className="text-xs font-normal text-emerald-700">/{totalQuestions}</span>
            ) : null}
          </span>
        </div>

        {/* ข้อที่ตอบผิด */}
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
          <div className="flex items-center gap-1.5 text-rose-800 mb-1">
            <LuCircleX className="h-4 w-4" aria-hidden="true" />
            <span className="text-[11px] font-bold">ตอบผิด</span>
          </div>
          <span className="text-lg font-black text-rose-900 font-mono">
            {wrongCount}
            {totalQuestions ? (
              <span className="text-xs font-normal text-rose-700">/{totalQuestions}</span>
            ) : null}
          </span>
        </div>

        {/* เวลาที่ใช้ */}
        <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3">
          <div className="flex items-center gap-1.5 text-[#6B7773] mb-1">
            <LuClock className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <span className="text-[11px] font-bold">เวลาที่ใช้</span>
          </div>
          <span className="text-xs sm:text-sm font-bold text-[#26332F] truncate block">
            {formatTimeSpent(timeSpentSecs) || "ไม่ระบุ"}
          </span>
        </div>

        {/* ครั้งที่ทำ */}
        <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3">
          <div className="flex items-center gap-1.5 text-[#6B7773] mb-1">
            <LuCircleHelp className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <span className="text-[11px] font-bold">ครั้งที่ทำ</span>
          </div>
          <span className="text-sm font-bold text-[#26332F]">
            {attemptNumber ? `ครั้งที่ ${attemptNumber}` : "ล่าสุด"}
          </span>
        </div>
      </div>

      {/* ข้อมูลเกณฑ์ผ่านและสิทธิ์ที่เหลือ */}
      <div className="mx-auto max-w-xl grid grid-cols-2 gap-3 mb-6">
        <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-left">
          <span className="text-[11px] font-semibold text-[#6B7773] block">
            เกณฑ์คะแนนผ่าน
          </span>
          <span className="text-sm font-bold text-[#26332F] font-mono">
            {passingScore}%
          </span>
        </div>

        <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-left">
          <span className="text-[11px] font-semibold text-[#6B7773] block">
            สิทธิ์การทำข้อสอบ
          </span>
          <span className="text-sm font-bold text-[#26332F]">
            {maxAttempts ? (
              remainingAttempts !== null && remainingAttempts > 0 ? (
                `เหลือ ${remainingAttempts} ครั้ง`
              ) : (
                <span className="text-rose-700">ใช้สิทธิ์ครบแล้ว</span>
              )
            ) : (
              "ไม่จำกัดจำนวนครั้ง"
            )}
          </span>
        </div>
      </div>

      {/* ส่วนทักษะ IoT ที่ปลดล็อก (Skill Tree & Unlocked Skills) */}
      {Array.isArray(result.unlocked_skills) && result.unlocked_skills.length > 0 && (
        <div className="mx-auto max-w-xl rounded-2xl border border-[#ABD1C6] bg-[#ABD1C6]/15 p-4 mb-6 text-left">
          <div className="flex items-center gap-2 mb-2 text-[#26332F]">
            <LuAward className="h-5 w-5 text-[#26332F]" aria-hidden="true" />
            <h4 className="text-xs font-bold uppercase tracking-wider">
              ทักษะ IoT ที่ได้รับการปลดล็อก (Unlocked Skills)
            </h4>
          </div>
          <div className="flex flex-wrap gap-2">
            {result.unlocked_skills.map((sk) => (
              <span
                key={sk}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#26332F] px-3 py-1 text-xs font-bold text-white font-mono shadow-2xs"
              >
                <LuSparkles className="h-3.5 w-3.5 text-[#ABD1C6]" />
                <span>{sk}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ส่วนทักษะและแนวคิดที่ควรทบทวนเพิ่มเติม */}
      {((Array.isArray(result.skills_to_review) && result.skills_to_review.length > 0) ||
        (Array.isArray(result.concepts_to_review) && result.concepts_to_review.length > 0)) && (
        <div className="mx-auto max-w-xl rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 mb-6 text-left space-y-3">
          <div className="flex items-center gap-2 text-[#26332F]">
            <LuBookOpen className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <h4 className="text-xs font-bold uppercase tracking-wider">
              หัวข้อที่แนะนำให้ศึกษาทบทวนเพิ่มเติม
            </h4>
          </div>

          {Array.isArray(result.skills_to_review) && result.skills_to_review.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#6B7773]">ทักษะ:</span>
              {result.skills_to_review.map((sk) => (
                <span
                  key={sk}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 font-mono"
                >
                  {sk}
                </span>
              ))}
            </div>
          )}

          {Array.isArray(result.concepts_to_review) && result.concepts_to_review.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#6B7773]">แนวคิดหลัก:</span>
              {result.concepts_to_review.map((cp) => (
                <span
                  key={cp}
                  className="rounded-lg border border-[#E5E9E7] bg-white px-2 py-0.5 text-xs font-medium text-[#26332F]"
                >
                  {cp}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* คำแนะนำขั้นตอนถัดไป (Next Recommendation) */}
      {result.next_recommendation && (
        <div className="mx-auto max-w-xl rounded-2xl border border-[#ABD1C6] bg-white p-4 mb-6 text-left shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7773] block mb-1">
            ภารกิจและบทเรียนถัดไปที่แนะนำ:
          </span>
          <p className="text-xs sm:text-sm font-semibold text-[#26332F] leading-relaxed">
            {result.next_recommendation}
          </p>
        </div>
      )}

      {/* ปุ่มดำเนินการ */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {onBackToCourse && (
          <button
            type="button"
            onClick={onBackToCourse}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5E9E7] bg-white px-5 py-2.5 text-sm font-bold text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer shadow-2xs"
          >
            <LuArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>กลับสู่คอร์สเรียน</span>
          </button>
        )}

        {canRetake && onRetake && (
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex items-center gap-2 rounded-xl bg-[#26332F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#26332F]/90 transition cursor-pointer shadow-xs"
          >
            <LuRotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>ทำแบบทดสอบอีกครั้ง</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default ExamResultCard;
