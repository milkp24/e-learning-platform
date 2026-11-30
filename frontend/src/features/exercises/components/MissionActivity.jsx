import { LuTarget, LuCircleCheck as LuCheckCircle2, LuListChecks, LuCheck, LuX, LuInfo } from "react-icons/lu";

/**
 * MissionActivity Component
 * กิจกรรมภารกิจเชิงปฏิบัติการ (Mission Activity)
 * แสดงชื่อภารกิจ คำแนะนำ ข้อกำหนด (Requirements) และเป้าหมาย (Goal)
 * เชื่อมโยงข้อมูลผ่าน ID/Reference จริงจาก Backend ไม่สร้างระบบภารกิจซ้ำ
 */
function MissionActivity({
  activity,
  value = "",
  onChange,
  disabled = false,
  feedback = null,
}) {
  const {
    id,
    title,
    instruction,
    score,
    mission_type = "project",
    requirements = [],
    goal,
    explanation,
  } = activity;

  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-4 transition hover:border-[#ABD1C6]">
      {/* Activity Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E7]/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
            <LuTarget className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7773]">
              ภารกิจท้าทาย ({mission_type})
            </span>
            <h4 className="text-base font-bold text-[#26332F]">{title}</h4>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-1 text-xs font-bold text-[#26332F]">
            {score} คะแนน
          </span>
          {feedback && (
            <span
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-bold ${
                feedback.is_correct
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              {feedback.is_correct ? (
                <>
                  <LuCheck className="h-3.5 w-3.5" /> ผ่านภารกิจ ({feedback.score}/{feedback.max_score})
                </>
              ) : (
                <>
                  <LuX className="h-3.5 w-3.5" /> ยังไม่สำเร็จ ({feedback.score}/{feedback.max_score})
                </>
              )}
            </span>
          )}
        </div>
      </div>

      {/* Instruction */}
      {instruction && (
        <p className="text-xs sm:text-sm text-[#6B7773] leading-relaxed">
          {instruction}
        </p>
      )}

      {/* Goal if provided */}
      {goal && (
        <div className="rounded-xl bg-[#ABD1C6]/15 border border-[#ABD1C6]/40 p-3 text-xs text-[#26332F] flex items-start gap-2">
          <LuCheckCircle2 className="h-4 w-4 text-[#004643] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">เป้าหมายภารกิจ: </span>
            <span>{goal}</span>
          </div>
        </div>
      )}

      {/* Requirements List */}
      {Array.isArray(requirements) && requirements.length > 0 && (
        <div className="space-y-2 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[#26332F]">
            <LuListChecks className="h-4 w-4 text-[#004643]" />
            <span>เงื่อนไขและข้อกำหนดภารกิจ (Requirements):</span>
          </div>
          <ul className="space-y-1.5 pl-6 list-disc text-[#6B7773]">
            {requirements.map((req, i) => (
              <li key={i}>{typeof req === "string" ? req : req?.title || req?.text || JSON.stringify(req)}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Student Deliverable Input (Response / Summary / Link) */}
      <div className="space-y-1.5">
        <label htmlFor={`mission-ans-${id}`} className="text-xs font-bold text-[#26332F]">
          ผลลัพธ์หรือรายงานสรุปผลการปฏิบัติภารกิจ:
        </label>
        <textarea
          id={`mission-ans-${id}`}
          rows={3}
          value={value || ""}
          onChange={(e) => onChange && onChange(id, e.target.value)}
          disabled={disabled}
          placeholder="บันทึกผลการทำภารกิจ ลิงก์โครงงาน หรือข้อสรุปของคุณที่นี่..."
          className="w-full rounded-xl border border-[#E5E9E7] bg-white p-3 text-xs sm:text-sm text-[#26332F] placeholder-gray-400 focus:border-[#ABD1C6] focus:outline-none focus:ring-2 focus:ring-[#ABD1C6]/30 disabled:bg-gray-100 disabled:text-gray-500"
        />
      </div>

      {/* Explanation / Feedback */}
      {feedback && (explanation || feedback.explanation) && (
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-3 text-xs text-[#26332F] space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#004643]">
            <LuInfo className="h-4 w-4" />
            <span>เกณฑ์การประเมิน:</span>
          </div>
          <p className="text-[#6B7773] leading-relaxed">
            {explanation || feedback.explanation}
          </p>
        </div>
      )}
    </div>
  );
}

export default MissionActivity;
