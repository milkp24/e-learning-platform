import { LuBuilding } from "react-icons/lu";
import SchoolTableRow from "./SchoolTableRow";

/**
 * SchoolTable — ตารางรายชื่อโรงเรียน (โรงเรียน / อีเมลติดต่อ / สถานะ / จัดการ)
 */
function SchoolTable({
  schools,
  isLoading,
  error,
  hasFilter,
  onRetry,
  onOpenDetailModal,
  onEdit,
  onDelete,
  canEditSchool,
  canDeleteSchool,
}) {
  if (isLoading && !schools.length) {
    return (
      <div className="space-y-3 py-16 text-center">
        <div className="inline-flex h-8 w-8 animate-spin rounded-full border-3 border-[#E5E9E7] border-t-[#ABD1C6]" />
        <p className="text-sm text-[#6B7773]">กำลังโหลดรายชื่อโรงเรียน...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 px-4 py-16 text-center">
        <p className="text-sm font-bold text-rose-600">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-xl bg-[#ABD1C6] px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#9bc3b7] cursor-pointer"
        >
          ลองใหม่อีกครั้ง
        </button>
      </div>
    );
  }

  if (!schools.length) {
    return (
      <div className="space-y-2 py-16 text-center">
        <LuBuilding className="mx-auto h-8 w-8 text-[#6B7773]" aria-hidden="true" />
        <p className="text-sm font-bold text-[#26332F]">
          {hasFilter ? "ไม่พบโรงเรียนตามเงื่อนไขที่ค้นหา" : "ยังไม่มีโรงเรียนในระบบ"}
        </p>
      </div>
    );
  }

  const showActions = canEditSchool || canDeleteSchool;

  return (
    <div className={`overflow-x-auto transition-opacity ${isLoading ? "opacity-60" : ""}`}>
      <table className="w-full text-left text-sm text-[#26332F]">
        <thead className="border-b border-[#E5E9E7] bg-[#FAFAFA] text-sm text-[#6B7773]">
          <tr>
            <th className="px-6 py-3.5 font-bold">โรงเรียน</th>
            <th className="px-6 py-3.5 font-bold">อีเมลติดต่อ</th>
            <th className="px-6 py-3.5 font-bold">สถานะ</th>
            {showActions && <th className="px-6 py-3.5 text-right font-bold">จัดการ</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E9E7]">
          {schools.map((school) => (
            <SchoolTableRow
              key={school.school_id}
              school={school}
              onOpenDetailModal={onOpenDetailModal}
              onEdit={onEdit}
              onDelete={onDelete}
              canEditSchool={canEditSchool}
              canDeleteSchool={canDeleteSchool}
              showActions={showActions}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default SchoolTable;
