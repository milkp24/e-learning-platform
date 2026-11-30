import { LuSquareCheck as LuCheckSquare, LuSquare, LuInfo } from "react-icons/lu";

/**
 * ChecklistSection Component
 * รายการตรวจสอบความสมบูรณ์ของแบบฝึกหัด (Checklist)
 * แสดง Title, Description, Required badge, Score
 * คำนวณคะแนนแสดงผลเบื้องต้นแบบ Real-time บนหน้าจอ โดยผลสรุปคะแนนจริงส่งไปให้ Backend ตัดสิน
 */
function ChecklistSection({
  checklists = [],
  checkedIds = [],
  onToggle,
  disabled = false,
  feedbackScores = null,
}) {
  if (!checklists || checklists.length === 0) {
    return null;
  }

  // เรียงลำดับตาม order
  const sortedChecklists = [...checklists].sort((a, b) => (a.order || 0) - (b.order || 0));

  // คำนวณคะแนนรวมของ Checklist ที่ถูกเลือกสำหรับ UX Display
  const currentChecklistScore = sortedChecklists.reduce((sum, item) => {
    return checkedIds.includes(String(item.id)) ? sum + (Number(item.score) || 0) : sum;
  }, 0);

  const totalPossibleScore = sortedChecklists.reduce(
    (sum, item) => sum + (Number(item.score) || 0),
    0
  );

  return (
    <section className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E7] pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
            <LuCheckSquare className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#26332F]">
              รายการตรวจสอบความสมบูรณ์ (Checklist)
            </h3>
            <p className="text-xs text-[#6B7773]">
              ทำเครื่องหมายในหัวข้อที่คุณได้ดำเนินการเสร็จสิ้นเรียบร้อยแล้ว
            </p>
          </div>
        </div>

        {/* Real-time Score Display */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#6B7773]">คะแนน Checklist ที่เลือก:</span>
          <span className="rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/20 px-3 py-1 font-mono text-xs font-bold text-[#004643]">
            {currentChecklistScore} / {totalPossibleScore} คะแนน
          </span>
        </div>
      </div>

      {/* Checklist Items List */}
      <div className="divide-y divide-[#E5E9E7]/60">
        {sortedChecklists.map((item) => {
          const itemId = String(item.id);
          const isChecked = checkedIds.includes(itemId);
          const isRequired = item.required;
          const score = Number(item.score) || 0;
          const earned = feedbackScores ? feedbackScores[itemId] : null;

          return (
            <div
              key={itemId}
              onClick={() => !disabled && onToggle && onToggle(itemId)}
              className={`flex items-start gap-3 py-3 transition ${
                disabled ? "cursor-default" : "cursor-pointer hover:bg-[#FAFAFA]"
              } rounded-xl px-2`}
            >
              <div className="pt-0.5 text-[#004643]">
                {isChecked ? (
                  <LuCheckSquare className="h-5 w-5 text-emerald-600" />
                ) : (
                  <LuSquare className="h-5 w-5 text-gray-400" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-xs sm:text-sm font-bold ${
                      isChecked ? "text-[#26332F]" : "text-[#6B7773]"
                    }`}
                  >
                    {item.title}
                  </span>

                  {isRequired && (
                    <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                      จำเป็น
                    </span>
                  )}
                </div>

                {item.description && (
                  <p className="mt-0.5 text-xs text-[#6B7773] leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>

              <div className="text-right shrink-0">
                <span className="font-mono text-xs font-bold text-[#26332F]">
                  +{score} คะแนน
                </span>
                {earned !== null && earned !== undefined && (
                  <div className="text-[11px] font-bold text-emerald-600">
                    ได้รับ {earned} คะแนน
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl bg-[#FAFAFA] p-3 text-[11px] text-[#6B7773] flex items-center gap-2 border border-[#E5E9E7]/60">
        <LuInfo className="h-4 w-4 text-[#004643] shrink-0" />
        <span>
          หมายเหตุ: คะแนนที่แสดงในส่วนนี้เป็นการคำนวณเบื้องต้น ระบบจะส่งคำตอบไปประเมินความถูกต้องและให้คะแนนสุดท้ายที่เซิร์ฟเวอร์
        </span>
      </div>
    </section>
  );
}

export default ChecklistSection;
