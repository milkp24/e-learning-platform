import { LuArrowUp, LuArrowDown } from "react-icons/lu";

/**
 * OrderingQuestion Component
 * แสดงโจทย์คำถามแบบเรียงลำดับ (Ordering Question)
 * ให้ผู้เรียนจัดเรียงขั้นตอนหรือรายการตามลำดับที่ถูกต้อง
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function OrderingQuestion({
  question,
  questionIndex,
  currentOrderedIds = [], // Array of option_ids in user's chosen order
  onUpdateOrder,
}) {
  const options = question.options || [];

  // Initialize or align ordered options
  const orderedOptions = (() => {
    if (currentOrderedIds && currentOrderedIds.length === options.length) {
      const optMap = new Map(options.map((o) => [o.option_id, o]));
      const list = [];
      for (const id of currentOrderedIds) {
        if (optMap.has(id)) {
          list.push(optMap.get(id));
        }
      }
      if (list.length === options.length) return list;
    }
    return options;
  })();

  const moveItem = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= orderedOptions.length) return;

    const newOrder = [...orderedOptions];
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;

    const newIds = newOrder.map((o) => o.option_id);
    onUpdateOrder(newIds);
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
              คำถามแบบเรียงลำดับ (จัดเรียงขั้นตอนให้ถูกต้อง)
            </span>
          </div>
          <span className="rounded-md bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F]">
            {question.points ?? 1} คะแนน
          </span>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-[#26332F] leading-relaxed">
          {question.question_text}
        </h3>
        <p className="mt-1 text-xs text-[#6B7773]">
          คำแนะนำ: ใช้ปุ่มลูกศรขึ้นหรือลงเพื่อปรับลำดับขั้นตอนจากเริ่มต้นไปจนสิ้นสุด (ลำดับที่ 1 คือขั้นตอนแรก)
        </p>
      </div>

      {/* รายการจัดเรียงลำดับ */}
      <div className="space-y-2.5">
        {orderedOptions.map((item, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === orderedOptions.length - 1;

          return (
            <div
              key={item.option_id}
              className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border border-[#E5E9E7] bg-white hover:border-[#ABD1C6] transition shadow-2xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#26332F] text-white font-bold text-xs font-mono shadow-2xs">
                  {idx + 1}
                </span>
                <span className="font-semibold text-sm text-[#26332F] leading-relaxed">
                  {item.option_text}
                </span>
              </div>

              {/* ปุ่มเลื่อนลำดับขึ้น / ลง */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={() => moveItem(idx, -1)}
                  className={`p-2 rounded-lg border transition cursor-pointer ${
                    isFirst
                      ? "opacity-30 border-gray-200 text-gray-400 cursor-not-allowed"
                      : "border-[#E5E9E7] bg-[#FAFAFA] text-[#26332F] hover:bg-[#ABD1C6]/30 hover:border-[#26332F]"
                  }`}
                  title="เลื่อนขึ้น"
                  aria-label="เลื่อนขึ้น"
                >
                  <LuArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => moveItem(idx, 1)}
                  className={`p-2 rounded-lg border transition cursor-pointer ${
                    isLast
                      ? "opacity-30 border-gray-200 text-gray-400 cursor-not-allowed"
                      : "border-[#E5E9E7] bg-[#FAFAFA] text-[#26332F] hover:bg-[#ABD1C6]/30 hover:border-[#26332F]"
                  }`}
                  title="เลื่อนลง"
                  aria-label="เลื่อนลง"
                >
                  <LuArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default OrderingQuestion;
