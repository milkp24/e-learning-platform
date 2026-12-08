import { useState } from "react";
import { LuCode, LuLightbulb, LuCheck, LuX, LuInfo, LuCircleCheck, LuCircleX, LuLoader } from "react-icons/lu";
import CheckStatusBox from "../../../components/common/CheckStatusBox";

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
  // คำใบ้: แสดงเฉพาะโหมดฝึกหัด (โหมดประเมินผลไม่มีคำใบ้ระหว่างทำ)
  allowHint = true,
  // ตรวจคำตอบทีละข้อระหว่างทำ (ไม่ส่งมา = ไม่มีปุ่มตรวจคำตอบ)
  onCheck = null,
  checking = false,
  checkResult = null, // { is_correct, answer }
  checkError = null,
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
        <label htmlFor={`fill-code-${id}`} className="block text-xs font-bold text-[#26332F]">
          คำตอบของคุณ (โค้ดที่ต้องการเติมลงในช่องว่าง):
        </label>
        {feedback ? (
          // หน้าทบทวนผล: แสดงคำตอบที่บันทึกไว้ในกรอบผลตรวจ
          <AnswerResultBox
            id={`fill-code-result-${id}`}
            isCorrect={Boolean(feedback.is_correct)}
            title={feedback.is_correct ? "ถูกต้อง" : "ไม่ถูกต้อง"}
            answer={value ?? feedback.user_answer}
            showAnswer
            correctAnswer={feedback.correct_answer}
          />
        ) : (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id={`fill-code-${id}`}
                type="text"
                value={value || ""}
                onChange={(e) => onChange && onChange(id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && onCheck && !checking && !disabled) {
                    e.preventDefault();
                    onCheck(id);
                  }
                }}
                disabled={disabled}
                aria-invalid={checkResult ? !checkResult.is_correct : undefined}
                aria-describedby={checkResult || checkError ? `fill-code-result-${id}` : undefined}
                placeholder="พิมพ์โค้ดหรือคำตอบที่ถูกต้อง..."
                className={`w-full rounded-xl border bg-white px-4 py-2.5 font-mono text-xs sm:text-sm text-[#26332F] placeholder-gray-400 focus:outline-none focus:ring-2 disabled:bg-gray-100 disabled:text-gray-500 ${
                  checkResult
                    ? checkResult.is_correct
                      ? "border-emerald-500 focus:ring-emerald-200"
                      : "border-rose-500 focus:ring-rose-200"
                    : "border-[#E5E9E7] focus:border-[#ABD1C6] focus:ring-[#ABD1C6]/30"
                }`}
              />
              {onCheck && (
                <button
                  type="button"
                  onClick={() => onCheck(id)}
                  disabled={disabled || checking}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#00332f] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {checking ? <LuLoader className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LuCheck className="h-4 w-4" aria-hidden="true" />}
                  {checking ? "กำลังตรวจ..." : "ตรวจคำตอบ"}
                </button>
              )}
            </div>
            <div aria-live="polite">
              {/* ผลตรวจระหว่างทำ: บอกแค่ผ่าน/ไม่ผ่าน ไม่มีเฉลย คำใบ้ หรือตำแหน่งที่ผิด
                  (เฉลยและคำอธิบายแสดงหลังส่งประเมินผลเท่านั้น ผ่าน prop feedback) */}
              {checkResult && (
                <CheckStatusBox id={`fill-code-result-${id}`} isCorrect={Boolean(checkResult.is_correct)} />
              )}
              {checkError && !checkResult && (
                <p id={`fill-code-result-${id}`} role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                  <LuX className="h-4 w-4" aria-hidden="true" /> {checkError}
                </p>
              )}
            </div>
          </>
        )}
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

      {/* Explanation after submission */}
      {/* คำอธิบายเฉลย: แสดงหลังส่งประเมินผลเท่านั้น */}
      {feedback && (feedback.explanation || explanation) && (
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-3 text-xs text-[#26332F] space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#004643]">
            <LuInfo className="h-4 w-4" />
            <span>คำอธิบายเฉลย:</span>
          </div>
          <p className="text-[#6B7773] leading-relaxed">
            {feedback.explanation || explanation}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * AnswerResultBox — กรอบแจ้งผลในหน้าทบทวนหลังส่งประเมินผล
 * บอกสถานะด้วยไอคอน + ข้อความ + สี (ไม่ใช้สีอย่างเดียว)
 * แสดงคำตอบของผู้เรียน และเฉลย (ถ้า Backend ส่งมา)
 * (ผลตรวจระหว่างทำใช้ CheckStatusBox ซึ่งไม่มีเฉลย)
 */
function AnswerResultBox({ id, isCorrect, title, subtitle, showAnswer = false, answer, correctAnswer }) {
  const Icon = isCorrect ? LuCircleCheck : LuCircleX;
  const correctList = Array.isArray(correctAnswer) ? correctAnswer : correctAnswer != null && correctAnswer !== "" ? [correctAnswer] : [];
  return (
    <div
      id={id}
      role="status"
      className={`mt-2 rounded-xl border p-3.5 space-y-2 ${
        isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-900"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${isCorrect ? "text-emerald-700" : "text-rose-700"}`} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-bold">{title}</p>
          {subtitle && <p className="text-xs">{subtitle}</p>}
        </div>
      </div>
      {showAnswer && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <span className="block text-[11px] font-bold">คำตอบของคุณ:</span>
            <code className="mt-1 block whitespace-pre-wrap break-words rounded-lg border border-[#E5E9E7] bg-white px-3 py-2 font-mono text-xs sm:text-sm text-[#26332F]">
              {answer ? String(answer) : <span className="font-sans text-[#6B7773]">ไม่ได้ตอบ</span>}
            </code>
          </div>
          {correctList.length > 0 && (
            <div>
              <span className="block text-[11px] font-bold text-emerald-800">เฉลย:</span>
              <code className="mt-1 block whitespace-pre-wrap break-words rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs sm:text-sm text-[#26332F]">
                {correctList.map(String).join(" หรือ ")}
              </code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default FillCodeActivity;
