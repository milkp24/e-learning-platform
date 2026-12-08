import { LuShuffle, LuListOrdered, LuCheck, LuX, LuInfo, LuArrowUp, LuArrowDown } from "react-icons/lu";

/**
 * MatchOrderActivity — กิจกรรมจับคู่และเรียงลำดับในแบบฝึกหัด (Phase 2 ข้อ 4, UAT-043–044)
 * - matching: เลือกฝั่งขวาให้แต่ละรายการฝั่งซ้าย  ค่าคำตอบ = { [ฝั่งซ้าย]: ฝั่งขวา }
 * - ordering: เลื่อนรายการขึ้น/ลง  ค่าคำตอบ = ["รายการ 1", "รายการ 2", ...]
 * Backend ส่งเฉพาะ left_items/right_items หรือ shuffled_items (ไม่ส่งเฉลย)
 */
function MatchOrderActivity({ activity, value, onChange, disabled = false, feedback = null }) {
  const { id, type, title, instruction, score } = activity;
  const isMatching = type === "matching";

  const leftItems = activity.left_items || (activity.pairs || []).map((p) => p.left);
  const rightItems = activity.right_items || (activity.pairs || []).map((p) => p.right);
  const baseOrder = activity.shuffled_items || activity.items || [];

  const matches = isMatching && value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const order = !isMatching && Array.isArray(value) && value.length ? value : baseOrder;

  const setMatch = (left, right) => onChange?.(id, { ...matches, [left]: right });
  const move = (idx, dir) => {
    const j = idx + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[idx], next[j]] = [next[j], next[idx]];
    onChange?.(id, next);
  };

  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-4 transition hover:border-[#ABD1C6]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E7]/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
            {isMatching ? <LuShuffle className="h-4 w-4" aria-hidden="true" /> : <LuListOrdered className="h-4 w-4" aria-hidden="true" />}
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7773]">
              {isMatching ? "จับคู่ (Matching)" : "เรียงลำดับ (Ordering)"}
            </span>
            <h4 className="text-base font-bold text-[#26332F]">{title}</h4>
          </div>
        </div>
        <span className="text-xs font-mono font-bold text-[#004643]">{score} คะแนน</span>
      </div>

      {instruction && <p className="text-sm text-[#26332F] whitespace-pre-wrap">{instruction}</p>}

      {isMatching ? (
        <div className="space-y-2">
          {leftItems.map((left) => (
            <div key={left} className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="sm:w-1/2 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2 text-sm font-semibold text-[#26332F]">
                {left}
              </span>
              <select
                value={matches[left] || ""}
                onChange={(e) => setMatch(left, e.target.value)}
                disabled={disabled}
                aria-label={`จับคู่กับ ${left}`}
                className="sm:w-1/2 rounded-xl border border-[#E5E9E7] bg-white px-3 py-2 text-sm outline-none focus:border-[#ABD1C6] cursor-pointer disabled:bg-[#FAFAFA]"
              >
                <option value="">-- เลือกคู่ --</option>
                {rightItems.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      ) : (
        <ol className="space-y-2">
          {order.map((text, idx) => (
            <li key={text} className="flex items-center gap-2 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#26332F] text-white text-xs font-bold font-mono">
                {idx + 1}
              </span>
              <span className="flex-1 text-sm font-semibold text-[#26332F]">{text}</span>
              {!disabled && (
                <>
                  <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="rounded-lg p-1.5 hover:bg-white disabled:opacity-30 cursor-pointer" aria-label={`เลื่อน ${text} ขึ้น`}>
                    <LuArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(idx, 1)} disabled={idx === order.length - 1} className="rounded-lg p-1.5 hover:bg-white disabled:opacity-30 cursor-pointer" aria-label={`เลื่อน ${text} ลง`}>
                    <LuArrowDown className="h-4 w-4" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      {feedback && (
        <div
          className={`rounded-xl border p-3 text-sm flex items-start gap-2 ${
            feedback.is_correct ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          {feedback.is_correct ? <LuCheck className="h-4 w-4 mt-0.5 shrink-0" /> : <LuX className="h-4 w-4 mt-0.5 shrink-0" />}
          <div>
            <p className="font-bold">
              {feedback.is_correct ? "ถูกต้องทั้งหมด" : "ยังไม่ถูกทั้งหมด"} ได้ {feedback.score} / {feedback.max_score} คะแนน
            </p>
            {/* เฉลย: แสดงหลังส่งประเมินผลเท่านั้น */}
            {Array.isArray(feedback.correct_answer) && feedback.correct_answer.length > 0 && (
              <div className="mt-2 text-xs text-[#26332F]">
                <span className="block font-bold text-emerald-800">เฉลย:</span>
                {isMatching ? (
                  <ul className="mt-1 space-y-0.5">
                    {feedback.correct_answer.map((p) => (
                      <li key={`${p.left}-${p.right}`}>
                        {p.left} → <span className="font-semibold">{p.right}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                    {feedback.correct_answer.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ol>
                )}
              </div>
            )}
            {feedback.explanation && (
              <p className="mt-1 flex items-start gap-1 text-xs">
                <LuInfo className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{feedback.explanation}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default MatchOrderActivity;
