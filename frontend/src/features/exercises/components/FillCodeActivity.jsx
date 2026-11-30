import { useState } from "react";
import { LuCode, LuLightbulb, LuCheck, LuX, LuInfo } from "react-icons/lu";

/**
 * FillCodeActivity Component
 * กิจกรรมเติมโค้ดในช่องว่าง (Fill in the code)
 * Frontend รับผิดชอบการแสดงผล Template, ช่องกรอกคำตอบ และคำใบ้
 * ผลการประเมินคะแนนจริงตัดสินโดย Backend เท่านั้น
 */
function FillCodeActivity({
  activity,
  value = "",
  onChange,
  disabled = false,
  feedback = null,
}) {
  const [showHint, setShowHint] = useState(false);

  const {
    id,
    title,
    instruction,
    score,
    code_template,
    language = "javascript",
    hint,
    explanation,
  } = activity;

  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-4 transition hover:border-[#ABD1C6]">
      {/* Activity Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E7]/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
            <LuCode className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7773]">
              กิจกรรมเติมโค้ด ({language})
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
                  <LuCheck className="h-3.5 w-3.5" /> ถูกต้อง ({feedback.score}/{feedback.max_score})
                </>
              ) : (
                <>
                  <LuX className="h-3.5 w-3.5" /> ไม่ถูกต้อง ({feedback.score}/{feedback.max_score})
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

      {/* Code Template Preview */}
      {code_template && (
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            โครงสร้างโค้ดต้นแบบ (Code Template):
          </label>
          <div className="overflow-x-auto rounded-xl border border-gray-800 bg-[#1E1E1E] p-4 text-gray-200 font-mono text-xs leading-relaxed">
            <pre>
              <code>{code_template}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Input Field for Answer */}
      <div className="space-y-1.5">
        <label htmlFor={`fill-code-${id}`} className="text-xs font-bold text-[#26332F] flex items-center justify-between">
          <span>คำตอบของคุณ (โค้ดที่ต้องการเติมลงในช่องว่าง):</span>
          <span className="text-[11px] font-mono text-[#6B7773]">Font: JetBrains Mono</span>
        </label>
        <div className="relative">
          <input
            id={`fill-code-${id}`}
            type="text"
            value={value || ""}
            onChange={(e) => onChange && onChange(id, e.target.value)}
            disabled={disabled}
            placeholder="พิมพ์โค้ดหรือคำตอบที่ถูกต้อง..."
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 font-mono text-xs sm:text-sm text-[#26332F] placeholder-gray-400 focus:border-[#ABD1C6] focus:outline-none focus:ring-2 focus:ring-[#ABD1C6]/30 disabled:bg-gray-100 disabled:text-gray-500"
          />
        </div>
      </div>

      {/* Hint Toggle */}
      {hint && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowHint(!showHint)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#004643] hover:underline cursor-pointer"
          >
            <LuLightbulb className="h-3.5 w-3.5" />
            <span>{showHint ? "ซ่อนคำใบ้" : "ต้องการคำใบ้หรือไม่?"}</span>
          </button>
          {showHint && (
            <div className="mt-2 rounded-xl bg-[#ABD1C6]/15 border border-[#ABD1C6]/40 p-3 text-xs text-[#26332F] leading-relaxed">
              <span className="font-bold">คำใบ้: </span>
              {hint}
            </div>
          )}
        </div>
      )}

      {/* Explanation after submission */}
      {feedback && (explanation || feedback.explanation) && (
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-3 text-xs text-[#26332F] space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#004643]">
            <LuInfo className="h-4 w-4" />
            <span>คำอธิบายเฉลย:</span>
          </div>
          <p className="text-[#6B7773] leading-relaxed">
            {explanation || feedback.explanation}
          </p>
        </div>
      )}
    </div>
  );
}

export default FillCodeActivity;
