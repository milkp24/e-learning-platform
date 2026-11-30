import { LuCircle, LuCircleDot, LuImage } from "react-icons/lu";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

/**
 * MultipleChoiceQuestion Component
 * แสดงโจทย์คำถามแบบปรนัย, ถูก/ผิด (True/False), และเลือกรูปภาพ (Image Choice)
 * รองรับรูปภาพประกอบคำถาม (Question Image) และรูปภาพในตัวเลือก (Option Image)
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function MultipleChoiceQuestion({
  question,
  questionIndex,
  selectedOptionId,
  onSelectOption,
}) {
  const options = question.options || [];
  const qType = question.question_type || "multiple_choice";
  const hasOptionImages = options.some((opt) => Boolean(opt.image_url)) || qType === "image_choice";

  const getQuestionTypeBadge = () => {
    if (qType === "image_choice") {
      return "คำถามแบบเลือกรูปภาพ (Image Choice)";
    }
    if (qType === "true_false") {
      return "คำถามแบบถูก / ผิด (True / False)";
    }
    return "คำถามแบบปรนัย (Multiple Choice)";
  };

  return (
    <div className="space-y-4">
      {/* ส่วนโจทย์คำถาม */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E9E7] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
              {questionIndex + 1}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7773]">
              {getQuestionTypeBadge()}
            </span>
          </div>
          <span className="rounded-md bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F]">
            {question.points ?? 1} คะแนน
          </span>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-[#26332F] leading-relaxed mb-3">
          {question.question_text}
        </h3>

        {/* รูปภาพประกอบคำถาม (ถ้ามี) */}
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

      {/* รายการตัวเลือกคำตอบ */}
      <div
        className={
          hasOptionImages
            ? "grid grid-cols-1 sm:grid-cols-2 gap-3.5"
            : "space-y-2.5"
        }
      >
        {options.map((opt, idx) => {
          const isSelected = selectedOptionId === opt.option_id;
          const choiceLetter = String.fromCharCode(65 + idx); // A, B, C, D...

          return (
            <button
              key={opt.option_id}
              type="button"
              onClick={() => onSelectOption(opt.option_id)}
              className={`w-full flex flex-col justify-between p-4 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? "border-[#26332F] bg-[#ABD1C6]/20 shadow-xs ring-2 ring-[#26332F]"
                  : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6] hover:bg-[#FAFAFA]"
              }`}
            >
              {/* รูปภาพของตัวเลือก (กรณีมีรูป) */}
              {opt.image_url && (
                <div className="w-full mb-3 overflow-hidden rounded-lg border border-[#E5E9E7] bg-[#FAFAFA] p-1.5 flex items-center justify-center">
                  <img
                    src={resolveMediaUrl(opt.image_url)}
                    alt={opt.option_text || `ตัวเลือก ${choiceLetter}`}
                    className="h-36 sm:h-40 w-full object-contain rounded-md"
                    loading="lazy"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 w-full">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold text-xs font-mono transition-colors ${
                      isSelected
                        ? "bg-[#26332F] text-white"
                        : "bg-[#FAFAFA] text-[#6B7773] border border-[#E5E9E7]"
                    }`}
                  >
                    {choiceLetter}
                  </span>
                  {opt.option_text && (
                    <span
                      className={`text-sm leading-relaxed ${
                        isSelected
                          ? "font-bold text-[#26332F]"
                          : "font-medium text-[#26332F]"
                      }`}
                    >
                      {opt.option_text}
                    </span>
                  )}
                </div>

                <div className="shrink-0 text-[#26332F]">
                  {isSelected ? (
                    <LuCircleDot className="h-5 w-5 text-[#26332F]" aria-hidden="true" />
                  ) : (
                    <LuCircle className="h-5 w-5 text-[#6B7773]/40" aria-hidden="true" />
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default MultipleChoiceQuestion;
