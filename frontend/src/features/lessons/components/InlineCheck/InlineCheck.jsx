import { useMemo, useState } from "react";
import { LuCircleHelp, LuCircleCheck, LuCircleX, LuLoader, LuRotateCcw } from "react-icons/lu";
import classroomService from "../../../../services/classroomService";
import { parseCheck, hasAnswerKey, gradeLocally } from "../../utils/inlineCheck";

// ======================================================
// InlineCheck — คำถามแทรกในบทเรียน (Content ชนิด "check")
// - ผู้เรียน: ส่งคำตอบไปตรวจที่ backend ได้ผลทันทีพร้อมเฉลยและคำอธิบาย ตอบซ้ำได้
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
  const locked = Boolean(result); // ตอบแล้ว: แสดงผลจนกว่าจะกด "ลองอีกครั้ง"

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    const payload = isShort ? { text_answer: textAnswer } : { option_id: selected };
    setError("");

    if (hasAnswerKey(question) || !content?.content_id || String(content.content_id).startsWith("temp")) {
      setResult(gradeLocally(question, payload));
      return;
    }

    setSubmitting(true);
    try {
      const res = await classroomService.answerCheck(content.content_id, payload);
      setResult(res.result);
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

  const optionStyle = (opt) => {
    const id = String(opt.id);
    if (result) {
      if (id === String(result.correct_option_id)) return "border-emerald-400 bg-emerald-50 text-emerald-900";
      if (id === String(result.selected_option_id)) return "border-rose-300 bg-rose-50 text-rose-900";
      return "border-gray-200 bg-white text-gray-500";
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
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            ตอบแล้ว · ลองตอบอีกครั้งได้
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
            onChange={(e) => setTextAnswer(e.target.value)}
            placeholder="พิมพ์คำตอบของคุณ"
            aria-label="คำตอบ"
            className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#004643] focus:outline-none disabled:bg-gray-50"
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
                  onChange={() => setSelected(opt.id)}
                  className="h-4 w-4 accent-[#004643]"
                />
                <span className="flex-1">{opt.text}</span>
                {result && String(opt.id) === String(result.correct_option_id) && (
                  <LuCircleCheck className="h-4 w-4 text-emerald-600" aria-label="คำตอบที่ถูก" />
                )}
              </label>
            ))}
          </div>
        )}

        {!result && (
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

      {result && (
        <div
          role="status"
          className={`rounded-xl border p-4 space-y-2 ${
            result.is_correct ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
          }`}
        >
          <p
            className={`flex items-center gap-1.5 text-sm font-bold ${
              result.is_correct ? "text-emerald-800" : "text-amber-800"
            }`}
          >
            {result.is_correct ? (
              <LuCircleCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <LuCircleX className="h-4 w-4" aria-hidden="true" />
            )}
            {result.is_correct ? "ถูกต้อง!" : "ยังไม่ถูก"}
          </p>
          {!result.is_correct && isShort && result.accepted_answers?.length > 0 && (
            <p className="text-sm text-gray-800">
              คำตอบที่ถูก: <span className="font-semibold">{result.accepted_answers.join(" / ")}</span>
            </p>
          )}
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
        </div>
      )}
    </section>
  );
}

export default InlineCheck;
