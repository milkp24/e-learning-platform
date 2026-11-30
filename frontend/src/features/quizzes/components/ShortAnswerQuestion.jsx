import { resolveMediaUrl } from "../../../utils/mediaUrl";

/**
 * ShortAnswerQuestion — คำถามแบบพิมพ์คำตอบ (Phase 2 ข้อ 8, UAT-016)
 * ระบบตรวจโดยไม่สนตัวพิมพ์เล็ก/ใหญ่และช่องว่างซ้ำ
 */
function ShortAnswerQuestion({ question, questionIndex, value = "", onChange }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E9E7] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
              {questionIndex + 1}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7773]">
              คำถามแบบพิมพ์คำตอบ (Short Answer)
            </span>
          </div>
          <span className="rounded-md bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F]">
            {question.points ?? 1} คะแนน
          </span>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-[#26332F] leading-relaxed mb-3 whitespace-pre-wrap">
          {question.question_text}
        </h3>

        {question.image_url && (
          <div className="mt-3 overflow-hidden rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2 flex justify-center">
            <img
              src={resolveMediaUrl(question.image_url)}
              alt={`โจทย์ข้อที่ ${questionIndex + 1}`}
              className="max-h-72 w-auto max-w-full rounded-lg object-contain shadow-2xs"
              loading="lazy"
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-4 shadow-2xs">
        <label htmlFor={`short-answer-${question.question_id}`} className="block text-xs font-bold text-[#26332F] mb-1.5">
          คำตอบของคุณ
        </label>
        <input
          id={`short-answer-${question.question_id}`}
          type="text"
          value={value}
          maxLength={2000}
          onChange={(e) => onChange(e.target.value)}
          placeholder="พิมพ์คำตอบ"
          className="w-full rounded-xl border border-[#E5E9E7] px-4 py-3 text-sm outline-none focus:border-[#ABD1C6]"
          autoComplete="off"
        />
      </div>
    </div>
  );
}

export default ShortAnswerQuestion;
