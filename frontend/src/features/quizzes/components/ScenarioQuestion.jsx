import { resolveMediaUrl } from "../../../utils/mediaUrl";
import {
  LuCircle,
  LuCircleDot,
  LuFileText,
  LuSparkles,
  LuAward,
} from "react-icons/lu";

/**
 * ScenarioQuestion Component
 * แสดงโจทย์คำถามสถานการณ์จำลอง (Scenario-based Assessment) สำหรับ IoT 101
 * มีกล่องบริบทสถานการณ์ (Scenario Context), รายละเอียดปัญหา, ทักษะ (Skill), และระดับความยาก
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ScenarioQuestion({
  question,
  questionIndex,
  selectedOptionId,
  onSelectOption,
}) {
  const options = question.options || [];

  const getDifficultyBadge = (difficulty) => {
    switch (difficulty?.toLowerCase()) {
      case "hard":
      case "ยาก":
      case "ท้าทาย":
        return {
          label: "ท้าทาย (Hard)",
          bg: "bg-rose-50 text-rose-800 border-rose-200",
        };
      case "medium":
      case "ปานกลาง":
        return {
          label: "ปานกลาง (Medium)",
          bg: "bg-amber-50 text-amber-800 border-amber-200",
        };
      default:
        return {
          label: "พื้นฐาน (Easy)",
          bg: "bg-emerald-50 text-emerald-800 border-emerald-200",
        };
    }
  };

  const diffBadge = getDifficultyBadge(question.difficulty);

  return (
    <div className="space-y-4">
      {/* ส่วนหัวและข้อมูลบริบทสถานการณ์ */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E7] pb-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
              {questionIndex + 1}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7773]">
              สถานการณ์จำลอง (Scenario Assessment)
            </span>

            {/* ป้ายทักษะ (Skill Tag) */}
            {question.skill && (
              <span className="rounded-md bg-[#26332F] px-2 py-0.5 text-[11px] font-bold text-white font-mono">
                {question.skill}
              </span>
            )}

            {/* ป้ายระดับความยาก */}
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${diffBadge.bg}`}
            >
              {diffBadge.label}
            </span>
          </div>

          <span className="rounded-md bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F]">
            {question.points ?? 1} คะแนน
          </span>
        </div>

        {/* กล่องบริบทสถานการณ์จำลอง (Scenario Narrative Box) */}
        {question.scenario && (
          <div className="rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/15 p-4 mb-4">
            <div className="flex items-center gap-2 mb-2 text-[#26332F]">
              <LuFileText className="h-4 w-4 shrink-0 text-[#26332F]" aria-hidden="true" />
              <h4 className="text-xs font-bold uppercase tracking-wider">
                บริบทสถานการณ์ (Scenario Context)
              </h4>
            </div>
            <p className="text-sm font-medium text-[#26332F] leading-relaxed whitespace-pre-line">
              {question.scenario}
            </p>
          </div>
        )}

        {/* คำถามหลัก */}
        <h3 className="text-base sm:text-lg font-bold text-[#26332F] leading-relaxed mb-3">
          {question.question_text}
        </h3>

        {/* รูปภาพประกอบสถานการณ์ (ถ้ามี) */}
        {question.image_url && (
          <div className="mt-3 overflow-hidden rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2 flex justify-center">
            <img
              src={resolveMediaUrl(question.image_url)}
              alt={`โจทย์สถานการณ์ข้อที่ ${questionIndex + 1}`}
              className="max-h-72 w-auto max-w-full rounded-lg object-contain shadow-2xs"
              loading="lazy"
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          </div>
        )}

        {/* แนวคิดที่เกี่ยวข้อง (Concept Tag) */}
        {question.concept && (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-[#6B7773]">
            <LuSparkles className="h-3.5 w-3.5 text-[#26332F]" aria-hidden="true" />
            <span>แนวคิดหลัก: </span>
            <span className="font-semibold text-[#26332F]">{question.concept}</span>
          </div>
        )}
      </div>

      {/* รายการตัวเลือกคำตอบ */}
      <div className="space-y-2.5">
        {options.map((opt, idx) => {
          const isSelected = selectedOptionId === opt.option_id;
          const choiceLetter = String.fromCharCode(65 + idx);

          return (
            <button
              key={opt.option_id || idx}
              type="button"
              onClick={() => onSelectOption(opt.option_id)}
              className={`w-full flex items-center justify-between p-4 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? "border-[#26332F] bg-[#ABD1C6]/20 shadow-xs ring-2 ring-[#26332F]"
                  : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6] hover:bg-[#FAFAFA]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 pr-2">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold text-xs font-mono transition-colors ${
                    isSelected
                      ? "bg-[#26332F] text-white"
                      : "bg-[#FAFAFA] text-[#6B7773] border border-[#E5E9E7]"
                  }`}
                >
                  {choiceLetter}
                </span>
                <span
                  className={`text-sm leading-relaxed ${
                    isSelected
                      ? "font-bold text-[#26332F]"
                      : "font-medium text-[#26332F]"
                  }`}
                >
                  {opt.option_text}
                </span>
              </div>

              <div className="shrink-0 text-[#26332F]">
                {isSelected ? (
                  <LuCircleDot className="h-5 w-5 text-[#26332F]" aria-hidden="true" />
                ) : (
                  <LuCircle className="h-5 w-5 text-[#6B7773]/40" aria-hidden="true" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default ScenarioQuestion;
