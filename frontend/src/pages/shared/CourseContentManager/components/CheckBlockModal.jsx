import { useEffect, useState } from "react";
import { LuX, LuPlus, LuTrash2, LuTriangleAlert as LuAlertTriangle, LuLightbulb } from "react-icons/lu";
import { CHECK_QUESTION_TYPES, parseCheck } from "../../../../features/lessons/utils/inlineCheck";

/**
 * CheckBlockModal Component
 * สร้าง / แก้ไขคำถามแทรกในบทเรียน (Content ชนิด "check")
 * - ปรนัย: 2–8 ตัวเลือก เลือกข้อที่ถูก 1 ข้อ ใส่คำอธิบายรายตัวเลือกได้ (ไม่บังคับ)
 * - ถูก / ผิด: เลือกว่าข้อความถูกหรือผิด
 * - เติมคำ: คำตอบที่ยอมรับได้หลายคำ (ไม่สนตัวพิมพ์เล็ก/ใหญ่และช่องว่าง)
 * - คำอธิบายเฉลยรวม: แสดงให้ผู้เรียนเห็นทุกครั้งหลังตอบ
 * ข้อมูลถูกตรวจซ้ำที่ backend (utils/inline_check.py) ตอนบันทึกฉบับร่าง
 */

const MAX_OPTIONS = 8;
const newOption = () => ({ id: Math.random().toString(36).slice(2, 10), text: "", is_correct: false, feedback: "" });
const defaultOptions = () => [newOption(), newOption(), newOption()];
const defaultTrueFalse = () => [
  { id: "true", text: "ถูก", is_correct: true, feedback: "" },
  { id: "false", text: "ผิด", is_correct: false, feedback: "" },
];

const inputClass =
  "w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3.5 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:bg-white focus:outline-none transition shadow-2xs";
const labelClass = "block text-xs font-bold uppercase tracking-wider text-[#26332F]";

function CheckBlockModal({ isOpen, onClose, initialData = null, onSave }) {
  const [questionType, setQuestionType] = useState("multiple_choice");
  const [questionText, setQuestionText] = useState("");
  const [options, setOptions] = useState(defaultOptions);
  const [tfOptions, setTfOptions] = useState(defaultTrueFalse);
  const [acceptedAnswers, setAcceptedAnswers] = useState([""]);
  const [explanation, setExplanation] = useState("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const q = parseCheck(initialData?.content_data);
    setError("");
    if (!q) {
      setQuestionType("multiple_choice");
      setQuestionText("");
      setOptions(defaultOptions());
      setTfOptions(defaultTrueFalse());
      setAcceptedAnswers([""]);
      setExplanation("");
      setShowFeedback(false);
      return;
    }
    setQuestionType(q.question_type);
    setQuestionText(q.question_text || "");
    setExplanation(q.explanation || "");
    const opts = q.options.map((o) => ({
      id: o.id,
      text: o.text || "",
      is_correct: Boolean(o.is_correct),
      feedback: o.feedback || "",
    }));
    setOptions(q.question_type === "multiple_choice" && opts.length ? opts : defaultOptions());
    setTfOptions(q.question_type === "true_false" && opts.length === 2 ? opts : defaultTrueFalse());
    setAcceptedAnswers(q.accepted_answers?.length ? q.accepted_answers : [""]);
    setShowFeedback(opts.some((o) => o.feedback));
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const updateOption = (index, patch) =>
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  const markCorrect = (index) => setOptions((prev) => prev.map((o, i) => ({ ...o, is_correct: i === index })));
  const removeOption = (index) => setOptions((prev) => prev.filter((_, i) => i !== index));

  const validate = () => {
    if (!questionText.trim()) return "กรุณากรอกโจทย์";
    if (questionType === "multiple_choice") {
      const filled = options.filter((o) => o.text.trim());
      if (filled.length < 2) return "คำถามปรนัยต้องมีตัวเลือกอย่างน้อย 2 ข้อ";
      if (filled.filter((o) => o.is_correct).length !== 1) return "กรุณาเลือกคำตอบที่ถูก 1 ข้อ (ข้อที่มีข้อความ)";
    }
    if (questionType === "short_answer" && !acceptedAnswers.some((a) => a.trim())) {
      return "กรุณากรอกคำตอบที่ยอมรับอย่างน้อย 1 คำตอบ";
    }
    return "";
  };

  const handleSave = (e) => {
    e.preventDefault();
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    const data = {
      question_type: questionType,
      question_text: questionText.trim(),
      explanation: explanation.trim(),
    };
    if (questionType === "multiple_choice") {
      data.options = options
        .filter((o) => o.text.trim())
        .map((o) => ({ ...o, text: o.text.trim(), feedback: showFeedback ? o.feedback.trim() : "" }));
    } else if (questionType === "true_false") {
      data.options = tfOptions.map((o) => ({ ...o, feedback: showFeedback ? o.feedback.trim() : "" }));
    } else {
      data.accepted_answers = acceptedAnswers.map((a) => a.trim()).filter(Boolean);
    }
    onSave({
      content_type: "check",
      content_data: JSON.stringify(data),
      caption: questionText.trim().slice(0, 255),
    });
  };

  const feedbackInput = (value, onChange) =>
    showFeedback && (
      <input
        type="text"
        value={value}
        maxLength={1000}
        onChange={(e) => onChange(e.target.value)}
        placeholder="ถ้าผู้เรียนเลือกข้อนี้ จะเห็นคำอธิบายนี้ (ไม่บังคับ)"
        className={`${inputClass} mt-1.5 text-xs`}
      />
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 transition-all">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border border-[#E5E9E7] bg-white shadow-2xl overflow-hidden animate-fadeIn">
        <div className="flex items-center justify-between border-b border-[#E5E9E7] px-6 py-4 bg-[#FAFAFA]">
          <div>
            <h3 className="text-base font-black text-[#26332F]">
              {initialData ? "แก้ไขคำถามแทรก" : "เพิ่มคำถามแทรก"}
            </h3>
            <p className="text-xs text-[#6B7773] mt-0.5">
              คำถามสั้น ๆ คั่นระหว่างเนื้อหา ผู้เรียนเห็นเฉลยทันทีหลังตอบ ไม่นับคะแนน
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B7773] hover:bg-gray-200 transition cursor-pointer"
          >
            <LuX className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-[11px] text-indigo-900">
            <LuLightbulb className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            <span>
              แนะนำ: ถามเฉพาะเรื่องที่เพิ่งสอนก่อนหน้าบล็อกนี้ แทรกหลังจบแต่ละแนวคิดสำคัญ ครั้งละ 1–3 ข้อ
              ผู้เรียนต้องตอบครบทุกข้อ (ไม่ต้องตอบถูก) จึงจะกด "เรียนจบแล้ว" ได้
            </span>
          </div>

          {/* ชนิดคำถาม */}
          <div className="space-y-1.5">
            <span className={labelClass}>ชนิดคำถาม</span>
            <div className="grid grid-cols-3 gap-2">
              {CHECK_QUESTION_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setQuestionType(t.value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    questionType === t.value
                      ? "border-[#004643] bg-[#ABD1C6]/30 text-[#004643]"
                      : "border-[#E5E9E7] bg-white text-[#6B7773] hover:bg-gray-50"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* โจทย์ */}
          <div className="space-y-1.5">
            <label htmlFor="check-question" className={labelClass}>
              โจทย์ <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="check-question"
              rows={3}
              value={questionText}
              maxLength={2000}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder={
                questionType === "true_false"
                  ? "เช่น ESP32 มีโมดูล Wi-Fi อยู่ในตัว"
                  : "เช่น อุปกรณ์ใดทำหน้าที่วัดค่าความชื้นในดิน"
              }
              className={`${inputClass} resize-none`}
            />
          </div>

          {/* ตัวเลือก / คำตอบ */}
          {questionType !== "short_answer" && (
            <div className="flex items-center justify-between">
              <span className={labelClass}>
                {questionType === "true_false" ? "คำตอบที่ถูก" : "ตัวเลือก (กดวงกลมเพื่อเลือกข้อที่ถูก)"}
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7773] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showFeedback}
                  onChange={(e) => setShowFeedback(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#004643]"
                />
                ใส่คำอธิบายรายตัวเลือก
              </label>
            </div>
          )}

          {questionType === "multiple_choice" && (
            <div className="space-y-2.5">
              {options.map((opt, index) => (
                <div
                  key={opt.id}
                  className={`rounded-xl border p-2.5 ${
                    opt.is_correct ? "border-emerald-300 bg-emerald-50/50" : "border-[#E5E9E7]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="check-correct"
                      checked={opt.is_correct}
                      onChange={() => markCorrect(index)}
                      aria-label={`ตั้งตัวเลือกที่ ${index + 1} เป็นคำตอบที่ถูก`}
                      className="h-4 w-4 accent-emerald-600 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={opt.text}
                      maxLength={500}
                      onChange={(e) => updateOption(index, { text: e.target.value })}
                      placeholder={`ตัวเลือกที่ ${index + 1}`}
                      className={inputClass}
                    />
                    {options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(index)}
                        aria-label={`ลบตัวเลือกที่ ${index + 1}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7773] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <LuTrash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {feedbackInput(opt.feedback, (v) => updateOption(index, { feedback: v }))}
                </div>
              ))}
              {options.length < MAX_OPTIONS && (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => [...prev, newOption()])}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#004643] hover:underline cursor-pointer"
                >
                  <LuPlus className="h-3.5 w-3.5" />
                  เพิ่มตัวเลือก
                </button>
              )}
            </div>
          )}

          {questionType === "true_false" && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {tfOptions.map((opt, index) => (
                <div
                  key={opt.id}
                  className={`rounded-xl border p-2.5 ${
                    opt.is_correct ? "border-emerald-300 bg-emerald-50/50" : "border-[#E5E9E7]"
                  }`}
                >
                  <label className="flex items-center gap-2 text-sm font-semibold text-[#26332F] cursor-pointer">
                    <input
                      type="radio"
                      name="check-tf"
                      checked={opt.is_correct}
                      onChange={() => setTfOptions((prev) => prev.map((o, i) => ({ ...o, is_correct: i === index })))}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    {opt.text}
                  </label>
                  {feedbackInput(opt.feedback, (v) =>
                    setTfOptions((prev) => prev.map((o, i) => (i === index ? { ...o, feedback: v } : o)))
                  )}
                </div>
              ))}
            </div>
          )}

          {questionType === "short_answer" && (
            <div className="space-y-2">
              <span className={labelClass}>
                คำตอบที่ยอมรับ <span className="text-rose-600">*</span>
              </span>
              {acceptedAnswers.map((ans, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={ans}
                    maxLength={500}
                    onChange={(e) =>
                      setAcceptedAnswers((prev) => prev.map((a, i) => (i === index ? e.target.value : a)))
                    }
                    placeholder={index === 0 ? "เช่น MQTT" : "คำตอบอื่นที่ยอมรับ เช่น คำสะกดอีกแบบ"}
                    className={inputClass}
                  />
                  {acceptedAnswers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setAcceptedAnswers((prev) => prev.filter((_, i) => i !== index))}
                      aria-label={`ลบคำตอบที่ ${index + 1}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7773] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <LuTrash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {acceptedAnswers.length < 10 && (
                <button
                  type="button"
                  onClick={() => setAcceptedAnswers((prev) => [...prev, ""])}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#004643] hover:underline cursor-pointer"
                >
                  <LuPlus className="h-3.5 w-3.5" />
                  เพิ่มคำตอบที่ยอมรับ
                </button>
              )}
              <p className="text-[11px] text-[#6B7773]">ระบบไม่สนตัวพิมพ์เล็ก/ใหญ่ และช่องว่างที่เกินมา</p>
            </div>
          )}

          {/* คำอธิบายเฉลย */}
          <div className="space-y-1.5">
            <label htmlFor="check-explanation" className={labelClass}>
              คำอธิบายเฉลย <span className="font-normal normal-case text-[#6B7773]">(แนะนำให้กรอก)</span>
            </label>
            <textarea
              id="check-explanation"
              rows={3}
              value={explanation}
              maxLength={3000}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="อธิบายว่าทำไมคำตอบนี้ถึงถูก ผู้เรียนจะเห็นทุกครั้งหลังตอบ"
              className={`${inputClass} resize-none`}
            />
            {!explanation.trim() && (
              <p className="text-[11px] text-amber-700">
                ถ้าไม่มีคำอธิบาย ผู้เรียนที่ตอบผิดจะรู้แค่ข้อที่ถูก แต่ไม่รู้ว่าเข้าใจผิดตรงไหน
              </p>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600">
              <LuAlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E9E7]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E9E7] bg-white px-5 py-2.5 text-xs font-bold text-[#26332F] hover:bg-gray-50 transition cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#ABD1C6] px-6 py-2.5 text-xs font-bold text-[#20302C] hover:bg-[#9bc3b7] active:scale-98 transition cursor-pointer shadow-sm"
            >
              บันทึกคำถาม
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CheckBlockModal;
