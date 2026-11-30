import { LuSearch } from "react-icons/lu";

const STATUS_TABS = [
  { value: "", label: "ทั้งหมด" },
  { value: "active", label: "เปิดใช้งาน" },
  { value: "inactive", label: "ปิดใช้งาน" },
];

/**
 * SchoolFilters — หัวการ์ดตาราง: ชื่อ "รายชื่อโรงเรียน" + ช่องค้นหา + แท็บสถานะ
 */
function SchoolFilters({ search, setSearch, statusFilter, setStatusFilter }) {
  return (
    <div className="flex flex-col gap-3 border-b border-[#E5E9E7] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
      <h2 className="text-lg font-black text-[#26332F]">รายชื่อโรงเรียน</h2>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative sm:w-72">
          <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7773]" aria-hidden="true" />
          <input
            type="search"
            aria-label="ค้นหาชื่อหรือรหัสโรงเรียน"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อหรือรหัสโรงเรียน"
            className="w-full rounded-xl border border-[#E5E9E7] bg-white py-2.5 pl-9 pr-3 text-sm text-[#26332F] placeholder-[#6B7773]/70 focus:border-[#ABD1C6] focus:outline-none"
          />
        </label>

        <div role="tablist" aria-label="กรองตามสถานะ" className="inline-flex rounded-xl bg-[#F0F2F1] p-1">
          {STATUS_TABS.map((t) => {
            const on = statusFilter === t.value;
            return (
              <button
                key={t.value || "all"}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setStatusFilter(t.value)}
                className={`rounded-lg px-4 py-1.5 text-sm transition cursor-pointer ${
                  on ? "bg-white font-bold text-[#004643] shadow-2xs" : "text-[#6B7773] hover:text-[#26332F]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default SchoolFilters;
