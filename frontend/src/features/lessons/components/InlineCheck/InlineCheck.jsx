import { useMemo, useState } from "react";
import { LuCircleHelp, LuLoader, LuRotateCcw } from "react-icons/lu";
import CheckStatusBox from "../../../../components/common/CheckStatusBox";
import classroomService from "../../../../services/classroomService";
import { parseCheck, hasAnswerKey, gradeLocally } from "../../utils/inlineCheck";

// ======================================================
// InlineCheck — คำถามแทรกในบทเรียน (Content ชนิด "check")
// - ผู้เรียน: ส่งคำตอบไปตรวจที่ backend ได้ผลทันที ตอบซ้ำได้
//   ตอบผิด: บอกแค่ "ยังไม่ผ่านการตรวจสอบ" ไม่เฉลย ไม่ใบ้ ไม่ชี้ข้อที่ถูก แก้คำตอบแล้วกดตรวจใหม่ได้เลย
//   ตอบถูก: "ผ่านการตรวจสอบแล้ว" แล้วจึงเห็นคำอธิบายของผู้สอน
// - ผู้สอน / หน้าดูตัวอย่าง: ข้อมูลมีเฉลยอยู่แล้ว ตรวจในหน้าเว็บเลย ไม่บันทึกผล
// status   = { answered, is_correct } จากความคืบหน้าของบท (null = ไม่ได้ติดตาม)
// onAnswered(progress) = แจ้งความคืบหน้าใหม่หลังตอบ (ปุ่มเรียนจบจะได้อัปเดตทันที)
// ======================================================

const TYPE_LABELS = {
  multiple_choice: "เลือกคำตอบที่ถูกต้อง",
  true_false: "ข้อความนี้ถูกหรือผิด",
  short_answer: "พิมพ์คำตอบ",
};

function InlineCheck({ content, status = null, onAnswered }) {
  const question = useMemo(() => parseCheck(content?.content_data), [content?.content_data]);
  const [selected, setSelected] = useState(null);
  const [textAnswer, setTextAnswer] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!question) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-500">
        คำถามนี้ข้อมูลไม่สมบูรณ์
      </div>
    );
  }

  const isShort = question.question_type === "short_answer";
  const canSubmit = isShort ? textAnswer.trim().length > 0 : Boolean(selected);
  const passed = Boolean(result?.is_correct);
  const locked = passed || submitting; // ผ่านแล้วล็อกไว้จนกว่าจะกด "ลองตอบอีกครั้ง" ตอบผิดแก้ต่อได้ทันที

  // แก้คำตอบหลังตรวจแล้ว: ล้างผลเดิม เพื่อไม่ให้เข้าใจผิดว่าเป็นผลของคำตอบใหม่
  const clearStaleResult = () => {
    if (result) setResult(null);
    if (error) setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    const payload = isShort ? { text_answer: textAnswer } : { option_id: selected };
    setError("");
    setResult(null);

    if (hasAnswerKey(question) || !content?.content_id || String(content.content_id).startsWith("temp")) {
      setResult(hideSolutionIfWrong(gradeLocally(question, payload)));
      return;
    }

    setSubmitting(true);
    try {
      const res = await classroomService.answerCheck(content.content_id, payload);
      setResult(hideSolutionIfWrong(res.result));
      if (res.progress) onAnswered?.(res.progress);
    } catch (err) {
      setError(err.response?.data?.message || "ส่งคำตอบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  };

  const retry = () => {
    setResult(null);
    setSelected(null);
    setTextAnswer("");
  };

  // ไม่ไฮไลต์ข้อที่ถูก/ผิด เพื่อไม่ให้ตัดตัวเลือกจนเหลือข้อที่ถูก ผลบอกในกรอบผลตรวจด้านล่างเท่านั้น
  const optionStyle = (opt) => {
    const id = String(opt.id);
    if (passed) {
      return id === String(selected) ? "border-emerald-400 bg-emerald-50 text-emerald-900" : "border-gray-200 bg-white text-gray-500";
    }
    return id === String(selected)
      ? "border-[#004643] bg-[#ABD1C6]/25 text-[#004643]"
      : "border-gray-200 bg-white text-gray-800 hover:border-[#ABD1C6] hover:bg-[#ABD1C6]/10";
  };

  return (
    <section
      aria-label="คำถามระหว่างบทเรียน"
      className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 sm:p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-800">
          <LuCircleHelp className="h-4 w-4" aria-hidden="true" />
          คำถามระหว่างบทเรียน · {TYPE_LABELS[question.question_type]}
        </span>
        {status?.answered && !result && (
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              status.is_correct ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-gray-200 bg-white text-gray-600"
            }`}
          >
            {status.is_correct ? "ผ่านการตรวจสอบแล้ว · ลองตอบอีกครั้งได้" : "ตอบแล้ว · ยังไม่ผ่าน"}
          </span>
        )}
      </div>

      <p className="whitespace-pre-wrap text-sm sm:text-base font-semibold text-gray-900">{question.question_text}</p>

      <form onSubmit={submit} className="space-y-3">
        {isShort ? (
          <input
            type="text"
            value={textAnswer}
            disabled={locked}
            maxLength={500}
            onChange={(e) => {
              setTextAnswer(e.target.value);
              clearStaleResult();
            }}
            aria-invalid={result ? !result.is_correct : undefined}
            placeholder="พิมพ์คำตอบของคุณ"
            aria-label="คำตอบ"
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm focus:outline-none disabled:bg-gray-50 ${
              result ? (result.is_correct ? "border-emerald-500" : "border-rose-500") : "border-gray-200 focus:border-[#004643]"
            }`}
          />
        ) : (
          <div className={`grid gap-2 ${question.question_type === "true_false" ? "grid-cols-2" : ""}`}>
            {question.options.map((opt) => (
              <label
                key={opt.id}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${optionStyle(opt)} ${
                  locked ? "cursor-default" : "cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name={`check-${content?.content_id}`}
                  value={opt.id}
                  checked={String(selected) === String(opt.id)}
                  disabled={locked}
                  onChange={() => {
                    setSelected(opt.id);
                    clearStaleResult();
                  }}
                  className="h-4 w-4 accent-[#004643]"
                />
                <span className="flex-1">{opt.text}</span>
              </label>
            ))}
          </div>
        )}

        {!passed && (
          <button
            type="submit"
            disabled={!canSubmit || submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#004643] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#003835] transition cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
          >
            {submitting && <LuLoader className="h-4 w-4 animate-spin" aria-hidden="true" />}
            ตรวจคำตอบ
          </button>
        )}
        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      </form>

      <div aria-live="polite">
        {result && (
          <CheckStatusBox isCorrect={Boolean(result.is_correct)} className="mt-0">
            {/* ส่วนนี้แสดงเฉพาะตอนผ่านแล้ว (CheckStatusBox ไม่แสดง children เมื่อยังไม่ผ่าน) */}
            {result.feedback && <p className="whitespace-pre-wrap text-sm text-gray-800">{result.feedback}</p>}
            {result.explanation && (
              <p className="whitespace-pre-wrap text-sm text-gray-700">
                <span className="font-semibold">คำอธิบาย: </span>
                {result.explanation}
              </p>
            )}
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-[#004643] hover:underline cursor-pointer"
            >
              <LuRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              ลองตอบอีกครั้ง
            </button>
          </CheckStatusBox>
        )}
      </div>
    </section>
  );
}

// กันไว้อีกชั้น: ตอบผิดต้องไม่มีเฉลย คำใบ้ หรือคำอธิบาย แม้ข้อมูลจะติดมา (เช่น หน้าดูตัวอย่างของผู้สอน)
function hideSolutionIfWrong(result) {
  if (!result || result.is_correct) return result;
  return { ...result, feedback: "", explanation: "", correct_option_id: null, accepted_answers: null };
}

export default InlineCheck;
