import { LuTrash2 } from "react-icons/lu";

// ตัวอักษรแรกของชื่อที่ไม่ใช่คำนำหน้า "โรงเรียน" เช่น "โรงเรียนตัวอย่าง A" → "A", "สาธิต" → "ส"
export function schoolInitial(name = "") {
  const words = name.replace(/^โรงเรียน/, "").trim().split(/\s+/).filter(Boolean);
  const last = words[words.length - 1] || name;
  const ch = /^[A-Za-z0-9]/.test(last) ? last[0] : (words[0] || name).replace(/^[ะ-๎]+/, "")[0];
  return (ch || "?").toUpperCase();
}

export function SchoolStatusBadge({ status, size = "md" }) {
  const active = status === "active";
  const pad = size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs";
  return (
    <span
      className={`inline-flex items-center rounded-full font-bold ${pad} ${
        active ? "bg-emerald-50 text-[#004643]" : "bg-gray-100 text-[#4B5563]"
      }`}
    >
      {active ? "เปิดใช้งาน" : "ปิดใช้งาน"}
    </span>
  );
}

/**
 * SchoolTableRow — 1 แถวโรงเรียน (คลิกชื่อเพื่อดูรายละเอียด)
 */
function SchoolTableRow({
  school,
  onOpenDetailModal,
  onEdit,
  onDelete,
  canEditSchool,
  canDeleteSchool,
  showActions,
}) {
  return (
    <tr className="transition hover:bg-[#FAFAFA]">
      <td className="px-6 py-4">
        <button
          type="button"
          onClick={() => onOpenDetailModal(school)}
          title="ดูรายละเอียด ห้องเรียน และสมาชิก"
          className="group flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-base font-black text-[#004643]">
            {schoolInitial(school.name)}
          </span>
          <span className="min-w-0">
            <span className="block font-bold text-[#26332F] group-hover:text-[#004643]">{school.name}</span>
            <span className="block text-xs text-[#6B7773]">
              รหัสโรงเรียน: {school.code || "—"} · {school.member_count ?? 0} สมาชิก · {school.classroom_count ?? 0} ห้องเรียน
            </span>
          </span>
        </button>
      </td>

      <td className="px-6 py-4 text-[#26332F]">{school.contact_email || <span className="text-[#6B7773]">—</span>}</td>

      <td className="px-6 py-4">
        <SchoolStatusBadge status={school.status} />
      </td>

      {showActions && (
        <td className="px-6 py-4">
          <div className="flex items-center justify-end gap-2">
            {canEditSchool && (
              <button
                type="button"
                onClick={() => onEdit(school)}
                className="rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#004643] shadow-2xs transition hover:border-[#ABD1C6] hover:bg-[#ABD1C6]/20 cursor-pointer"
              >
                แก้ไข
              </button>
            )}
            {canDeleteSchool && (
              <button
                type="button"
                onClick={() => onDelete(school)}
                title="ลบโรงเรียน"
                aria-label={`ลบ ${school.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-[#6B7773] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <LuTrash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </td>
      )}
    </tr>
  );
}

export default SchoolTableRow;
