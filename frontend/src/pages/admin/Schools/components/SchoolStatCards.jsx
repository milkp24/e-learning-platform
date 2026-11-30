/**
 * SchoolStatCards — การ์ดสรุปจำนวนโรงเรียนทั้งระบบ (ทั้งหมด / เปิดใช้งาน / ปิดใช้งาน)
 * stats มาจาก GET /admin/schools (ไม่ขึ้นกับคำค้นหรือตัวกรอง)
 */
function SchoolStatCards({ stats }) {
  const cards = [
    { label: "โรงเรียนทั้งหมด", value: stats.total, color: "text-[#26332F]" },
    { label: "เปิดใช้งาน", value: stats.active, color: "text-[#004643]" },
    { label: "ปิดใช้งาน", value: stats.inactive, color: "text-[#4B5563]" },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <div key={c.label} className="rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs">
          <p className="text-sm text-[#6B7773]">{c.label}</p>
          <p className={`mt-2 text-4xl font-black tabular-nums ${c.color}`}>{c.value}</p>
        </div>
      ))}
    </div>
  );
}

export default SchoolStatCards;
