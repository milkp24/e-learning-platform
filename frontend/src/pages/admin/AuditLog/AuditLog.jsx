import { Fragment, useCallback, useEffect, useState } from "react";
import { LuSearch, LuRotateCcw, LuDownload, LuChevronDown, LuChevronRight, LuChevronLeft, LuChevronsLeft, LuChevronsRight } from "react-icons/lu";
import adminService from "../../../services/adminService";
import { notify } from "../../../store/useToastStore";
import { DETAIL_LABELS, ENTITY_LABELS, formatDetailValue } from "../../../utils/auditLogFormat";

// ======================================================
// AuditLog — หน้าประวัติการใช้งานระบบ (Phase 2 ข้อ 20, Feature 9.11) เฉพาะ Super Admin
// - ตาราง: วันที่และเวลา, ผู้ใช้งานและบทบาท, ประเภทกิจกรรม, การกระทำ, ข้อมูลที่เกี่ยวข้อง, IP Address
// - กรองตามผู้ใช้งาน ประเภทกิจกรรม การกระทำ และช่วงวันที่ / ดูรายละเอียดย้อนหลัง / ส่งออก CSV
// ======================================================

const EMPTY = { user: "", category: "all", action: "all", date_from: "", date_to: "" };

const CATEGORY_TONE = {
  create: "bg-emerald-50 text-emerald-800 border-emerald-200",
  update: "bg-sky-50 text-sky-800 border-sky-200",
  delete: "bg-rose-50 text-rose-800 border-rose-200",
  login: "bg-violet-50 text-violet-800 border-violet-200",
  logout: "bg-slate-50 text-slate-700 border-slate-200",
  export: "bg-amber-50 text-amber-800 border-amber-200",
  security: "bg-orange-50 text-orange-800 border-orange-200",
  other: "bg-[#FAFAFA] text-[#6B7773] border-[#E5E9E7]",
};

const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "medium" }) : "-";

function DetailValue({ value }) {
  if (value == null || value === "") return <span className="text-[#6B7773]">-</span>;
  if (Array.isArray(value)) return <span>{formatDetailValue(value)}</span>;
  if (typeof value === "object") return <code className="break-all text-[11px]">{JSON.stringify(value)}</code>;
  return <span className="break-all">{formatDetailValue(value)}</span>;
}

function AuditLog() {
  const [filters, setFilters] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [data, setData] = useState({ logs: [], total: 0, total_pages: 1 });
  const [options, setOptions] = useState({ categories: [], actions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [exporting, setExporting] = useState(false);

  const toParams = (f) => {
    const p = {};
    if (f.user.trim()) p.user = f.user.trim();
    if (f.category !== "all") p.category = f.category;
    if (f.action !== "all") p.action = f.action;
    if (f.date_from) p.date_from = f.date_from;
    if (f.date_to) p.date_to = f.date_to;
    return p;
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminService.getAuditLogs({ ...toParams(applied), page, per_page: perPage });
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || "โหลดประวัติการใช้งานระบบไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setLoading(false);
    }
  }, [applied, page, perPage]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    adminService.getAuditLogOptions().then(setOptions).catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e?.preventDefault();
    if (filters.date_from && filters.date_to && filters.date_from > filters.date_to) {
      notify.error("วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด");
      return;
    }
    setExpanded(null);
    setPage(1);
    setApplied(filters);
  };

  // dropdown ประเภท/การกระทำ: กรองทันทีที่เลือก (ช่องค้นหาชื่อและวันที่ยังกด "ค้นหา" เหมือนเดิม)
  const applySelect = (patch) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (next.date_from && next.date_to && next.date_from > next.date_to) return;
    setExpanded(null);
    setPage(1);
    setApplied(next);
  };
  const hasPendingFilters = JSON.stringify(filters) !== JSON.stringify(applied);

  const handleReset = () => {
    setFilters(EMPTY);
    setApplied(EMPTY);
    setPage(1);
    setExpanded(null);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await adminService.downloadAuditLogCsv(toParams(applied));
      notify.success("ดาวน์โหลด Audit Log แล้ว");
    } catch (err) {
      notify.error(err.response?.data?.message || "ส่งออก Audit Log ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setExporting(false);
    }
  };

  const actionOptions = options.actions.filter((a) => filters.category === "all" || a.category === filters.category);
  const totalPages = data.total_pages || 1;
  const field = "w-full rounded-xl border border-[#E5E9E7] bg-white px-3 py-2 text-sm outline-none focus:border-[#ABD1C6]";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#26332F]">Audit Log</h1>
        <p className="text-sm text-[#6B7773]">ประวัติการใช้งานระบบ ใครทำอะไร เมื่อไร และจากที่ไหน</p>
      </div>

      {/* ตัวกรอง */}
      <form onSubmit={handleSearch} className="grid grid-cols-1 gap-3 rounded-3xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs font-bold text-[#26332F]">
          ผู้ใช้งาน
          <input type="text" value={filters.user} onChange={(e) => setFilters({ ...filters, user: e.target.value })}
            placeholder="ชื่อหรืออีเมล" className={field} />
        </label>
        <label className="space-y-1 text-xs font-bold text-[#26332F]">
          ประเภทกิจกรรม
          <select value={filters.category} onChange={(e) => applySelect({ category: e.target.value, action: "all" })} className={field}>
            <option value="all">ทั้งหมด</option>
            {options.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs font-bold text-[#26332F]">
          การกระทำ
          <select value={filters.action} onChange={(e) => applySelect({ action: e.target.value })} className={field}>
            <option value="all">ทั้งหมด</option>
            {actionOptions.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </label>
        <div className="space-y-1 text-xs font-bold text-[#26332F]">
          ช่วงวันที่
          <div className="flex items-center gap-1.5">
            <input type="date" aria-label="วันที่เริ่มต้น" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} className={field} />
            <span className="text-[#6B7773]">–</span>
            <input type="date" aria-label="วันที่สิ้นสุด" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} className={field} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-4">
          {hasPendingFilters && (
            <span className="mr-auto text-xs font-semibold text-amber-700" role="status">
              มีตัวกรองที่ยังไม่ได้ใช้ กด "ค้นหา" เพื่ออัปเดตรายการ
            </span>
          )}
          <button type="button" onClick={handleReset} className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] cursor-pointer">
            <LuRotateCcw className="h-4 w-4" aria-hidden="true" /> ล้างตัวกรอง
          </button>
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#003835] cursor-pointer">
            <LuSearch className="h-4 w-4" aria-hidden="true" /> ค้นหา
          </button>
        </div>
      </form>

      {/* ตาราง */}
      <section className="space-y-3 rounded-3xl border border-[#E5E9E7] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 text-[#6B7773]">
            <span>ทั้งหมด <b className="text-[#26332F]">{data.total.toLocaleString("th-TH")}</b> รายการ</span>
            <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
              className="rounded-lg border border-[#E5E9E7] px-2 py-1 text-xs cursor-pointer" aria-label="จำนวนต่อหน้า">
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} ต่อหน้า</option>)}
            </select>
          </div>
          <button type="button" onClick={handleExport} disabled={exporting || data.total === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] px-3 py-1.5 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] disabled:opacity-50 cursor-pointer">
            <LuDownload className="h-4 w-4" aria-hidden="true" /> {exporting ? "กำลังส่งออก..." : "ดาวน์โหลด CSV"}
          </button>
        </div>

        {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E9E7] text-left text-xs text-[#6B7773]">
                <th className="w-8" />
                <th className="py-2 pr-3 font-semibold whitespace-nowrap">วันที่และเวลา</th>
                <th className="px-3 py-2 font-semibold">ผู้ใช้งาน</th>
                <th className="px-3 py-2 font-semibold">ประเภท</th>
                <th className="px-3 py-2 font-semibold">การกระทำ</th>
                <th className="px-3 py-2 font-semibold">ข้อมูลที่เกี่ยวข้อง</th>
                <th className="px-3 py-2 font-semibold">IP Address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-[#6B7773]">กำลังโหลด...</td></tr>
              ) : data.logs.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-[#6B7773]">ไม่พบประวัติตามเงื่อนไขที่เลือก</td></tr>
              ) : (
                data.logs.map((log) => {
                  const open = expanded === log.id;
                  const details = log.details_data && typeof log.details_data === "object" ? log.details_data : null;
                  return (
                    <Fragment key={log.id}>
                      <tr className="border-b border-[#E5E9E7]/70 hover:bg-[#FAFAFA] cursor-pointer" onClick={() => setExpanded(open ? null : log.id)}>
                        <td className="py-2 text-[#6B7773]">
                          <button type="button" aria-label={open ? "ซ่อนรายละเอียด" : "ดูรายละเอียด"} aria-expanded={open} className="p-1 cursor-pointer">
                            {open ? <LuChevronDown className="h-4 w-4" /> : <LuChevronRight className="h-4 w-4" />}
                          </button>
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap text-xs">{fmtDateTime(log.created_at)}</td>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-[#26332F]">{log.user_name}</p>
                          <p className="text-[11px] text-[#6B7773]">
                            {log.user_role_label}{log.user_email ? ` · ${log.user_email}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold ${CATEGORY_TONE[log.category] || CATEGORY_TONE.other}`}>
                            {log.category_label}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-[#26332F]">{log.action_label}</td>
                        <td className="px-3 py-2 text-xs text-[#6B7773]">
                          {ENTITY_LABELS[log.entity_type] || log.entity_type || "-"}
                          {(() => {
                            // ชื่อรายการ (แบบทดสอบ/แบบฝึกหัด/คอร์ส) หรืออีเมลบัญชีเป้าหมาย (สร้าง/แก้ไขผู้ใช้)
                            const questionSubject = details?.quiz_title
                              ? `${details.quiz_title}${details?.question_text ? ` · "${details.question_text}"` : ""}`
                              : details?.question_text;
                            const subject =
                              details?.title || questionSubject || details?.target_email || details?.created_email || details?.email;
                            return subject ? `: ${subject}` : "";
                          })()}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-[#6B7773]">{log.ip_address || "-"}</td>
                      </tr>
                      {open && (
                        <tr className="bg-[#FAFAFA]">
                          <td />
                          <td colSpan={6} className="px-3 py-3">
                            <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
                              <div><dt className="inline font-bold text-[#26332F]">รหัส action: </dt><dd className="inline font-mono">{log.action}</dd></div>
                              <div><dt className="inline font-bold text-[#26332F]">รหัสข้อมูล: </dt><dd className="inline font-mono break-all">{log.entity_id || "-"}</dd></div>
                              {details
                                ? Object.entries(details).map(([k, v]) => (
                                    <div key={k}>
                                      <dt className="inline font-bold text-[#26332F]">{DETAIL_LABELS[k] || k}: </dt>
                                      <dd className="inline"><DetailValue value={v} /></dd>
                                    </div>
                                  ))
                                : log.details && <div className="sm:col-span-2 break-all">{log.details}</div>}
                            </dl>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* แบ่งหน้า */}
        {totalPages > 1 && (
          <nav aria-label="แบ่งหน้า" className="flex items-center justify-center gap-1 pt-2 text-sm">
            <PageBtn label="หน้าแรก" disabled={page === 1} onClick={() => setPage(1)}><LuChevronsLeft className="h-4 w-4" /></PageBtn>
            <PageBtn label="ก่อนหน้า" disabled={page === 1} onClick={() => setPage(page - 1)}><LuChevronLeft className="h-4 w-4" /></PageBtn>
            <span className="px-3 text-xs text-[#6B7773]">หน้า <b className="text-[#26332F]">{page}</b> / {totalPages}</span>
            <PageBtn label="ถัดไป" disabled={page >= totalPages} onClick={() => setPage(page + 1)}><LuChevronRight className="h-4 w-4" /></PageBtn>
            <PageBtn label="หน้าสุดท้าย" disabled={page >= totalPages} onClick={() => setPage(totalPages)}><LuChevronsRight className="h-4 w-4" /></PageBtn>
          </nav>
        )}
      </section>
    </div>
  );
}

function PageBtn({ label, disabled, onClick, children }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className="rounded-lg p-1.5 text-[#26332F] hover:bg-[#FAFAFA] disabled:opacity-30 cursor-pointer">
      {children}
    </button>
  );
}

export default AuditLog;
