import { resolveMediaUrl } from "../../../../utils/mediaUrl";

// ======================================================
// AnswerValue — แสดงคำตอบ/เฉลยของคำถามทุกประเภทให้อ่านได้
// รองรับข้อความ, รายการ (เรียงลำดับ/เฉลยหลายแบบ), JSON (จับคู่), และรูปภาพ
// ======================================================

const isImage = (v) =>
  typeof v === "string" &&
  (/^(\/api\/v1\/media\/|data:image\/)/i.test(v.trim()) || /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(v.trim()));

function Single({ value }) {
  const str = String(value).trim();
  if (isImage(str)) {
    return <img src={resolveMediaUrl(str)} alt="ตัวเลือกรูปภาพ" className="inline-block h-12 w-12 rounded-lg border border-[#E5E9E7] bg-white object-contain p-0.5" loading="lazy" />;
  }
  return <span>{str}</span>;
}

function AnswerValue({ value, emptyText = "ไม่ได้ตอบ" }) {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
    return <span className="text-[#6B7773]">{emptyText}</span>;
  }
  if (typeof value === "string" && /^[[{]/.test(value.trim())) {
    try {
      return <AnswerValue value={JSON.parse(value)} emptyText={emptyText} />;
    } catch {
      /* แสดงเป็นข้อความปกติ */
    }
  }
  if (Array.isArray(value)) {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {value.map((v, i) => (
          <span key={i} className="inline-flex items-center gap-1.5">
            {i > 0 && <span className="text-[#6B7773]">,</span>}
            {typeof v === "object" && v !== null ? <AnswerValue value={v} /> : <Single value={v} />}
          </span>
        ))}
      </span>
    );
  }
  if (typeof value === "object") {
    return (
      <span className="flex flex-col gap-0.5">
        {Object.entries(value).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <Single value={k} /> <span className="text-[#6B7773]">→</span> <Single value={v} />
          </span>
        ))}
      </span>
    );
  }
  return <Single value={value} />;
}

export default AnswerValue;
