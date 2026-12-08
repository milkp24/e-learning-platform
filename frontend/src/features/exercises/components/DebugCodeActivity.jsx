import { useState } from "react";
import { LuBug, LuLightbulb, LuCheck, LuX, LuRotateCcw, LuTerminal, LuInfo } from "react-icons/lu";

/**
 * DebugCodeActivity Component
 * กิจกรรมแก้ไขจุดบกพร่องในโค้ด (Debug Code)
 * รองรับ Initial Code, Monospace Textarea สำหรับแก้ไขโค้ด, Expected Output
 * ไม่ Execute Code บนเบราว์เซอร์ แต่ส่งให้ Backend ประเมินตาม Contract
 */
function DebugCodeActivity({
  activity,
  value = "",
  onChange,
  disabled = false,
  feedback = null,
  // คำใบ้: แสดงเฉพาะโหมดฝึกหัด (โหมดประเมินผลไม่มีคำใบ้ระหว่างทำ)
  allowHint = true,
}) {
  const [showHint, setShowHint] = useState(false);

  const {
    id,
    title,
    instruction,
    score,
    initial_code = "",
    expected_output = "",
    language = "javascript",
    hint,
    explanation,
  } = activity;

  // โค้ดปัจจุบัน (ถ้ายังไม่เคยพิมพ์ ให้ใช้ initial_code)
  const currentCode = value !== undefined && value !== null ? value : initial_code;

  const handleReset = () => {
    if (disabled) return;
    onChange && onChange(id, initial_code);
  };

  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-4 transition hover:border-[#ABD1C6]">
      {/* Activity Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E7]/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
            <LuBug className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7773]">
              กิจกรรมดีบักโค้ด ({language})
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
                  <LuCheck className="h-3.5 w-3.5" /> ผ่าน ({feedback.score}/{feedback.max_score})
                </>
              ) : (
                <>
                  <LuX className="h-3.5 w-3.5" /> ยังไม่ผ่าน ({feedback.score}/{feedback.max_score})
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

      {/* Expected Output if provided */}
      {expected_output && (
        <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#26332F]">
            <LuTerminal className="h-3.5 w-3.5 text-[#004643]" />
            <span>ผลลัพธ์ที่คาดหวัง (Expected Output):</span>
          </div>
          <pre className="overflow-x-auto font-mono text-[11px] text-[#26332F] bg-white p-2 rounded-lg border border-[#E5E9E7]">
            <code>{expected_output}</code>
          </pre>
        </div>
      )}

      {/* Code Editor (Monospace Textarea) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor={`debug-code-${id}`} className="font-bold text-[#26332F]">
            โค้ดที่ต้องการแก้ไข (Code Editor):
          </label>
          <button
            type="button"
            onClick={handleReset}
            disabled={disabled}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6B7773] hover:text-[#26332F] disabled:opacity-50 cursor-pointer"
            title="รีเซ็ตกลับเป็นโค้ดเริ่มต้น"
          >
            <LuRotateCcw className="h-3 w-3" />
            <span>รีเซ็ตโค้ด</span>
          </button>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-gray-800 bg-[#1E1E1E]">
          <div className="flex items-center justify-between border-b border-gray-700/60 bg-[#252526] px-4 py-1.5 text-[11px] font-mono text-gray-400">
            <span>Editor ({language})</span>
            <span className="text-[10px] text-gray-400">JetBrains Mono</span>
          </div>
          <textarea
            id={`debug-code-${id}`}
            value={currentCode}
            onChange={(e) => onChange && onChange(id, e.target.value)}
            disabled={disabled}
            rows={8}
            spellCheck="false"
            className="w-full resize-y bg-[#1E1E1E] p-4 font-mono text-xs leading-relaxed text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#ABD1C6] disabled:opacity-70"
            placeholder="// แก้ไขโค้ดให้ถูกต้องที่นี่..."
          />
        </div>
      </div>

      {/* Hint Toggle */}
      {hint && allowHint && !feedback && (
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

      {/* เฉลย: แสดงหลังส่งประเมินผลเท่านั้น */}
      {feedback && feedback.correct_answer && (
        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-emerald-800">เฉลย (โค้ดที่ถูกต้อง):</span>
          <div className="overflow-x-auto rounded-xl border border-emerald-300 bg-[#1E1E1E] p-4 text-gray-100 font-mono text-xs leading-relaxed">
            <pre>
              <code>{String(feedback.correct_answer)}</code>
            </pre>
          </div>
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

export default DebugCodeActivity;
