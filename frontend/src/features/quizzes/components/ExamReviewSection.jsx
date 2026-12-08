import { LuCheck, LuX, LuInfo } from "react-icons/lu";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

/**
 * ExamReviewSection Component
 * แสดงเฉลยคำตอบพร้อมคำอธิบายแบบละเอียดหลังส่งข้อสอบ
 * รองรับการแสดงผลรูปภาพของโจทย์คำถาม และรูปภาพในคำตอบ/เฉลย
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExamReviewSection({
  reviews = [],
  // ข้อความหัวข้อ/ป้ายคำตอบ ปรับได้เมื่อใช้ในหน้าผู้สอน/ผู้ดูแล (ค่าเริ่มต้นเป็นมุมมองผู้เรียนเหมือนเดิม)
  title = "เฉลยและทบทวนคำตอบ (Answer Review)",
  subtitle = "ตรวจสอบคำตอบของคุณเทียบกับเฉลยที่ถูกต้องพร้อมคำอธิบายประกอบ",
  answerLabel = "คำตอบของคุณ:",
}) {
  if (!reviews || reviews.length === 0) return null;

  const isImageUrl = (val) => {
    if (typeof val !== "string") return false;
    const s = val.trim().toLowerCase();
    return (
      s.startsWith("/api/v1/media/") ||
      s.startsWith("http://") ||
      s.startsWith("https://") ||
      s.startsWith("data:image/") ||
      /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(s)
    );
  };

  const renderSingleValue = (val) => {
    if (val === null || val === undefined) return "ไม่ได้ตอบ";
    const str = String(val).trim();
    if (isImageUrl(str)) {
      return (
        <div className="inline-block p-1">
          <img
            src={str}
            alt="Option"
            className="h-16 w-16 sm:h-20 sm:w-20 object-contain rounded-lg border border-[#E5E9E7] bg-white p-1 shadow-2xs"
            loading="lazy"
            onError={(e) => {
              e.target.parentElement.innerHTML = `<span class="text-xs font-mono text-rose-600">${str}</span>`;
            }}
          />
        </div>
      );
    }
    return <span>{str}</span>;
  };

  const renderAnswerContent = (val) => {
    if (val === null || val === undefined) return <span className="text-[#6B7773]">ไม่ได้ตอบ</span>;

    // Handle Array
    if (Array.isArray(val)) {
      return (
        <div className="flex flex-wrap gap-2 items-center">
          {val.map((item, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              {i > 0 && <span className="text-[#6B7773] font-bold">,</span>}
              {renderSingleValue(item)}
            </span>
          ))}
        </div>
      );
    }

    // Handle Object
    if (typeof val === "object") {
      return (
        <div className="space-y-1.5">
          {Object.entries(val).map(([k, v], i) => (
            <div key={i} className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-bold">{renderSingleValue(k)}</span>
              <span className="text-[#6B7773] font-bold">{"->"}</span>
              <span>{renderSingleValue(v)}</span>
            </div>
          ))}
        </div>
      );
    }

    // Handle JSON string
    if (typeof val === "string" && (val.startsWith("{") || val.startsWith("["))) {
      try {
        const parsed = JSON.parse(val);
        return renderAnswerContent(parsed);
      } catch {
        // Fallback to normal string
      }
    }

    // Handle delimiter string (e.g. left -> right)
    if (typeof val === "string" && val.includes("->")) {
      const parts = val.split("->");
      return (
        <div className="flex items-center gap-2">
          <span>{renderSingleValue(parts[0].trim())}</span>
          <span className="text-[#6B7773] font-bold">{"->"}</span>
          <span>{renderSingleValue(parts[1].trim())}</span>
        </div>
      );
    }

    return renderSingleValue(val);
  };

  const getQuestionTypeLabel = (type) => {
    switch (type) {
      case "multiple_choice":
        return "ปรนัย";
      case "true_false":
        return "ถูก / ผิด";
      case "image_choice":
        return "เลือกรูปภาพ";
      case "matching":
        return "จับคู่";
      case "ordering":
        return "เรียงลำดับ";
      case "short_answer":
        return "พิมพ์คำตอบ";
      case "scenario":
        return "สถานการณ์จำลอง (Scenario)";
      case "simulation":
        return "จำลองการทำงาน (Simulation)";
      case "architecture_builder":
        return "สถาปัตยกรรมระบบ (Architecture Builder)";
      default:
        return "ข้อสอบ";
    }
  };

  return (
    <div className="space-y-6 mt-8">
      <div className="border-b border-[#E5E9E7] pb-3">
        <h3 className="text-lg font-bold text-[#26332F]">
          {title}
        </h3>
        <p className="text-xs text-[#6B7773] mt-0.5">
          {subtitle}
        </p>
      </div>

      <div className="space-y-5">
        {reviews.map((item, idx) => {
          const isCorrect = Boolean(item.is_correct);
          const earned = item.score ?? 0;
          const maxPts = item.max_score ?? 1;

          return (
            <div
              key={item.question_id || idx}
              className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-2xs space-y-4"
            >
              {/* หัวข้อคำถามและคะแนนที่ได้ */}
              <div className="flex items-start justify-between gap-3 border-b border-[#E5E9E7] pb-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
                    {idx + 1}
                  </span>
                  <div>
                    <span className="rounded-md bg-[#FAFAFA] border border-[#E5E9E7] px-2 py-0.5 text-[11px] font-bold text-[#6B7773]">
                      {getQuestionTypeLabel(item.question_type)}
                    </span>
                    <h4 className="mt-1.5 text-sm sm:text-base font-bold text-[#26332F] leading-relaxed">
                      {item.question_text}
                    </h4>

                    {/* แสดงรูปภาพประกอบโจทย์ถ้ามี */}
                    {item.image_url && (
                      <div className="mt-2.5 overflow-hidden rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-1.5 max-w-sm">
                        <img
                          src={resolveMediaUrl(item.image_url)}
                          alt={`โจทย์ข้อที่ ${idx + 1}`}
                          className="max-h-48 w-auto rounded-lg object-contain"
                          loading="lazy"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* ป้ายคะแนนที่ได้รับ */}
                <div className="shrink-0 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      isCorrect
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                        : earned > 0
                        ? "bg-amber-50 border border-amber-200 text-amber-800"
                        : "bg-rose-50 border border-rose-200 text-rose-800"
                    }`}
                  >
                    {isCorrect ? (
                      <LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <LuX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {earned} / {maxPts} คะแนน
                    </span>
                  </span>
                </div>
              </div>

              {/* เปรียบเทียบคำตอบ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                {/* คำตอบของผู้เรียน */}
                <div
                  className={`rounded-xl border p-3.5 ${
                    isCorrect
                      ? "border-emerald-200 bg-emerald-50/50 text-emerald-900"
                      : "border-rose-200 bg-rose-50/50 text-rose-900"
                  }`}
                >
                  <span className="font-bold block text-[11px] uppercase tracking-wider mb-1.5">
                    {answerLabel}
                  </span>
                  <div className="font-semibold break-words">
                    {renderAnswerContent(item.user_answer)}
                  </div>
                </div>

                {/* เฉลยที่ถูกต้อง */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-emerald-950">
                  <span className="font-bold block text-[11px] uppercase tracking-wider text-emerald-800 mb-1.5">
                    คำตอบที่ถูกต้อง:
                  </span>
                  <div className="font-semibold break-words">
                    {renderAnswerContent(item.correct_answer)}
                  </div>
                </div>
              </div>

              {/* คำอธิบายเฉลย */}
              {item.explanation && (
                <div className="rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/15 p-3.5 text-xs text-[#26332F] leading-relaxed">
                  <div className="flex items-center gap-1.5 font-bold text-[#26332F] mb-1">
                    <LuInfo className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
                    <span>คำอธิบายเฉลย:</span>
                  </div>
                  <p>{item.explanation}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ExamReviewSection;
