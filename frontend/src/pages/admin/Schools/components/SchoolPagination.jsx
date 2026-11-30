// เลขหน้าที่จะแสดง: ไม่เกิน 7 ปุ่ม ที่เหลือใช้ "…"
function pageItems(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const items = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  if (start > 2) items.push("…");
  for (let i = start; i <= end; i += 1) items.push(i);
  if (end < pages - 1) items.push("…");
  items.push(pages);
  return items;
}

/**
 * SchoolPagination — "แสดง X รายการ จากทั้งหมด N โรงเรียน" + ปุ่มเลขหน้า
 */
function SchoolPagination({ total, shown, page, pages, onPageChange }) {
  if (!total) return null;

  return (
    <div className="flex flex-col gap-3 border-t border-[#E5E9E7] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm text-[#6B7773]">
        แสดง {shown} รายการ จากทั้งหมด {total} โรงเรียน
      </span>
      {pages > 1 && (
        <nav aria-label="เลขหน้า" className="flex flex-wrap gap-1.5">
          {pageItems(page, pages).map((p, i) =>
            p === "…" ? (
              <span key={`gap-${i}`} className="flex h-10 w-8 items-center justify-center text-[#6B7773]">…</span>
            ) : (
              <button
                key={p}
                type="button"
                aria-current={p === page ? "page" : undefined}
                onClick={() => onPageChange(p)}
                className={`h-10 min-w-10 rounded-xl px-3 text-sm font-bold transition cursor-pointer ${
                  p === page
                    ? "bg-[#004643] text-white"
                    : "border border-[#E5E9E7] bg-white text-[#26332F] hover:bg-gray-50"
                }`}
              >
                {p}
              </button>
            )
          )}
        </nav>
      )}
    </div>
  );
}

export default SchoolPagination;
