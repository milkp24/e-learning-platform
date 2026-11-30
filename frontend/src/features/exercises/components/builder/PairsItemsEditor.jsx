/**
 * PairsItemsEditor — ตัวแก้ไขกิจกรรมจับคู่และเรียงลำดับในแบบฝึกหัด (Phase 2 ข้อ 4, UAT-043–044)
 * - matching: pairs = [{ left, right }] อย่างน้อย 2 คู่
 * - ordering: items = ["ขั้นที่ 1", "ขั้นที่ 2", ...] เรียงตามลำดับที่ถูกต้อง
 */
const inputCls = "w-full rounded-xl border border-[#E5E9E7] bg-white p-2";

export function MatchingPairsEditor({ pairs, onChange }) {
  const list = pairs && pairs.length ? pairs : [{ left: "", right: "" }, { left: "", right: "" }];
  const update = (idx, key, value) => onChange(list.map((p, i) => (i === idx ? { ...p, [key]: value } : p)));
  return (
    <div className="md:col-span-3 space-y-2">
      <label className="font-bold text-[#26332F]">คู่ที่ถูกต้อง (ซ้าย → ขวา)</label>
      {list.map((p, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <input
            type="text"
            value={p.left}
            onChange={(e) => update(idx, "left", e.target.value)}
            placeholder={`ฝั่งซ้าย ${idx + 1} เช่น DHT22`}
            className={inputCls}
          />
          <span className="text-[#6B7773] font-bold">→</span>
          <input
            type="text"
            value={p.right}
            onChange={(e) => update(idx, "right", e.target.value)}
            placeholder="ฝั่งขวา เช่น วัดอุณหภูมิ"
            className={inputCls}
          />
          {list.length > 2 && (
            <button
              type="button"
              onClick={() => onChange(list.filter((_, i) => i !== idx))}
              className="shrink-0 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              ลบ
            </button>
          )}
        </div>
      ))}
      {list.length < 20 && (
        <button
          type="button"
          onClick={() => onChange([...list, { left: "", right: "" }])}
          className="text-xs font-bold text-[#004643] hover:underline cursor-pointer"
        >
          + เพิ่มคู่
        </button>
      )}
    </div>
  );
}

export function OrderingItemsEditor({ items, onChange }) {
  const list = items && items.length ? items : ["", ""];
  const move = (idx, dir) => {
    const j = idx + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[idx], next[j]] = [next[j], next[idx]];
    onChange(next);
  };
  return (
    <div className="md:col-span-3 space-y-2">
      <label className="font-bold text-[#26332F]">รายการตามลำดับที่ถูกต้อง (บนสุดคือลำดับแรก)</label>
      {list.map((text, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#26332F] text-white text-xs font-bold font-mono">
            {idx + 1}
          </span>
          <input
            type="text"
            value={text}
            onChange={(e) => onChange(list.map((t, i) => (i === idx ? e.target.value : t)))}
            placeholder={`ขั้นที่ ${idx + 1}`}
            className={inputCls}
          />
          <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="shrink-0 rounded-lg px-2 py-1 text-xs hover:bg-[#FAFAFA] disabled:opacity-30 cursor-pointer" aria-label="เลื่อนขึ้น">
            ↑
          </button>
          <button type="button" onClick={() => move(idx, 1)} disabled={idx === list.length - 1} className="shrink-0 rounded-lg px-2 py-1 text-xs hover:bg-[#FAFAFA] disabled:opacity-30 cursor-pointer" aria-label="เลื่อนลง">
            ↓
          </button>
          {list.length > 2 && (
            <button
              type="button"
              onClick={() => onChange(list.filter((_, i) => i !== idx))}
              className="shrink-0 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              ลบ
            </button>
          )}
        </div>
      ))}
      {list.length < 20 && (
        <button
          type="button"
          onClick={() => onChange([...list, ""])}
          className="text-xs font-bold text-[#004643] hover:underline cursor-pointer"
        >
          + เพิ่มรายการ
        </button>
      )}
    </div>
  );
}
