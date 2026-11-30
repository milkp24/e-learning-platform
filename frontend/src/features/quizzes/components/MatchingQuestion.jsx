import { useState } from "react";
import { LuArrowRight, LuCheck, LuX, LuSparkles, LuUnlink } from "react-icons/lu";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

/**
 * MatchingQuestion Component
 * แสดงโจทย์คำถามแบบจับคู่ (Interactive Matching)
 * รองรับ:
 * - Text -> Text
 * - Image -> Text
 * - Image -> Image
 * - Text -> Image
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 * Touch-friendly สำหรับทั้ง Desktop และ Mobile ผ่าน Click-to-Match Card Selection
 */
function MatchingQuestion({
  question,
  questionIndex,
  currentMatches = {}, // Record: { [leftItem]: rightItem }
  onUpdateMatches,
}) {
  const leftItems = question.left_items || [];
  const rightItems = question.right_items || [];

  // Active Left Item ที่ถูกเลือกเพื่อเตรียมจับคู่กับฝั่งขวา
  const [selectedLeft, setSelectedLeft] = useState(leftItems[0] || null);

  // ตรวจจับว่าเป็น URL รูปภาพหรือไม่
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

  // Helper สำหรับ Render เนื้อหา (รูปภาพ หรือ ข้อความ)
  const renderItemContent = (val, defaultAlt = "Item", sizeClass = "h-20 w-20 sm:h-24 sm:w-24") => {
    if (isImageUrl(val)) {
      return (
        <div className="flex flex-col items-center justify-center p-1">
          <img
            src={val}
            alt={defaultAlt}
            className={`${sizeClass} rounded-lg object-contain bg-white border border-[#E5E9E7] p-1 shadow-2xs`}
            loading="lazy"
            onError={(e) => {
              e.target.parentElement.innerHTML = `<span class="text-xs text-rose-600 font-mono">${val}</span>`;
            }}
          />
        </div>
      );
    }
    return (
      <span className="font-semibold text-sm sm:text-base text-[#26332F] leading-snug break-words">
        {val}
      </span>
    );
  };

  // จับคู่คู่ใหม่
  const handlePair = (left, right) => {
    const updated = { ...currentMatches };
    if (!right) {
      delete updated[left];
    } else {
      updated[left] = right;
    }
    onUpdateMatches(updated);

    // เลื่อนไปยัง Left Item ถัดไปที่ยังไม่ได้จับคู่โดยอัตโนมัติ
    const nextUnmatched = leftItems.find((item) => item !== left && !updated[item]);
    if (nextUnmatched) {
      setSelectedLeft(nextUnmatched);
    }
  };

  // ล้างการจับคู่ของข้อทางซ้าย
  const handleClearPair = (left, e) => {
    e?.stopPropagation();
    const updated = { ...currentMatches };
    delete updated[left];
    onUpdateMatches(updated);
    setSelectedLeft(left);
  };

  return (
    <div className="space-y-5">
      {/* ส่วนโจทย์คำถาม */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E9E7] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
              {questionIndex + 1}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7773]">
              คำถามแบบจับคู่ (Interactive Matching)
            </span>
          </div>
          <span className="rounded-md bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F]">
            {question.points ?? 1} คะแนน
          </span>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-[#26332F] leading-relaxed mb-2">
          {question.question_text}
        </h3>

        {/* รูปภาพประกอบคำถาม (ถ้ามี) */}
        {question.image_url && (
          <div className="my-3 overflow-hidden rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2 flex justify-center">
            <img
              src={resolveMediaUrl(question.image_url)}
              alt={`โจทย์ข้อที่ ${questionIndex + 1}`}
              className="max-h-64 w-auto max-w-full rounded-lg object-contain shadow-2xs"
              loading="lazy"
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          </div>
        )}

        <div className="rounded-xl bg-[#FAFAFA] border border-[#E5E9E7] p-3 text-xs text-[#6B7773] flex items-center gap-2">
          <LuSparkles className="h-4 w-4 text-[#004643] shrink-0" aria-hidden="true" />
          <span>
            วิธีทำ: คลิกเลือกรายการใน <strong>ฝั่งซ้าย (โจทย์)</strong> แล้วคลิกเลือกคำตอบที่ต้องการใน <strong>ฝั่งขวา (ตัวเลือก)</strong> เพื่อจับคู่
          </span>
        </div>
      </div>

      {/* พื้นที่กระดานจับคู่ Interactive Click-to-Match */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* คอลัมน์ฝั่งซ้าย (โจทย์ / คำถาม) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#26332F]">
              1. เลือกรายการฝั่งซ้าย ({leftItems.length} ข้อ)
            </span>
            <span className="text-xs font-semibold text-[#6B7773]">
              จับคู่แล้ว {Object.keys(currentMatches).length}/{leftItems.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {leftItems.map((leftItem, idx) => {
              const matchedRight = currentMatches[leftItem];
              const isSelected = selectedLeft === leftItem;
              const isPaired = Boolean(matchedRight);

              return (
                <div
                  key={idx}
                  onClick={() => setSelectedLeft(leftItem)}
                  className={`p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? "border-[#26332F] bg-[#ABD1C6]/20 shadow-xs ring-2 ring-[#26332F]"
                      : isPaired
                      ? "border-emerald-300 bg-emerald-50/40 hover:border-emerald-400"
                      : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6] hover:bg-[#FAFAFA]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold font-mono ${
                          isSelected
                            ? "bg-[#26332F] text-white"
                            : isPaired
                            ? "bg-emerald-700 text-white"
                            : "bg-[#FAFAFA] border border-[#E5E9E7] text-[#6B7773]"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        {renderItemContent(leftItem, `รายการซ้าย ${idx + 1}`)}
                      </div>
                    </div>

                    {isPaired && (
                      <button
                        type="button"
                        onClick={(e) => handleClearPair(leftItem, e)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                        title="ยกเลิกการจับคู่ข้อนี้"
                      >
                        <LuUnlink className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* แสดงรายการที่จับคู่อยู่ ณ ปัจจุบัน */}
                  {isPaired ? (
                    <div className="mt-1 flex items-center gap-2 rounded-lg bg-emerald-100/70 border border-emerald-200 px-3 py-1.5 text-xs text-emerald-900">
                      <LuCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                      <span className="font-semibold shrink-0">คู่กับ:</span>
                      <div className="flex items-center gap-1.5 truncate">
                        {isImageUrl(matchedRight) ? (
                          <img
                            src={matchedRight}
                            alt="Matched"
                            className="h-8 w-8 object-contain rounded border border-emerald-300 bg-white"
                          />
                        ) : (
                          <span className="font-bold truncate">{matchedRight}</span>
                        )}
                      </div>
                    </div>
                  ) : isSelected ? (
                    <div className="mt-1 text-xs font-bold text-[#004643] flex items-center gap-1.5">
                      <LuArrowRight className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                      <span>เลือกคำตอบในฝั่งขวาเพื่อจับคู่กับข้อนี้</span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* คอลัมน์ฝั่งขวา (ตัวเลือกคำตอบ) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#26332F]">
              2. คลิกคำตอบฝั่งขวาเพื่อจับคู่ ({rightItems.length} ตัวเลือก)
            </span>
            {selectedLeft && (
              <span className="text-xs font-semibold text-[#004643] bg-[#ABD1C6]/30 px-2 py-0.5 rounded-md">
                กำลังเลือกให้ข้อ: {leftItems.indexOf(selectedLeft) + 1}
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {rightItems.map((rightItem, rIdx) => {
              // ตรวจสอบว่าถูกจับคู่กับ leftItem ไหนอยู่หรือไม่
              const pairedLeftKeys = Object.entries(currentMatches)
                .filter(([_, r]) => r === rightItem)
                .map(([l]) => l);
              const isPairedWithActive = selectedLeft && currentMatches[selectedLeft] === rightItem;
              const isUsed = pairedLeftKeys.length > 0;
              const choiceLetter = String.fromCharCode(65 + rIdx);

              return (
                <button
                  key={rIdx}
                  type="button"
                  disabled={!selectedLeft}
                  onClick={() => {
                    if (selectedLeft) {
                      handlePair(selectedLeft, isPairedWithActive ? "" : rightItem);
                    }
                  }}
                  className={`w-full p-3.5 sm:p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isPairedWithActive
                      ? "border-[#26332F] bg-[#ABD1C6]/25 shadow-xs ring-2 ring-[#26332F]"
                      : isUsed
                      ? "border-emerald-200 bg-emerald-50/30 hover:border-[#26332F]"
                      : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6] hover:bg-[#FAFAFA]"
                  } ${!selectedLeft ? "opacity-60 cursor-not-allowed" : ""}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold font-mono ${
                        isPairedWithActive
                          ? "bg-[#26332F] text-white"
                          : isUsed
                          ? "bg-emerald-700 text-white"
                          : "bg-[#FAFAFA] border border-[#E5E9E7] text-[#6B7773]"
                      }`}
                    >
                      {choiceLetter}
                    </span>

                    <div className="min-w-0">
                      {renderItemContent(rightItem, `ตัวเลือก ${choiceLetter}`, "h-16 w-16 sm:h-20 sm:w-20")}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {isPairedWithActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white shadow-2xs">
                        <LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>จับคู่แล้ว</span>
                      </span>
                    ) : isUsed ? (
                      <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100/60 px-2 py-0.5 rounded">
                        ใช้ในข้อ {pairedLeftKeys.map((k) => leftItems.indexOf(k) + 1).join(", ")}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[#6B7773] group-hover:text-[#26332F]">
                        คลิกจับคู่
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default MatchingQuestion;
