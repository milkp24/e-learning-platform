import { useEffect, useRef, useState } from "react";
import ReportsHeader from "./components/ReportsHeader";
import ReportsMetricsSection from "./components/ReportsMetricsSection";
import PopularCoursesSection from "./components/PopularCoursesSection";
import adminService from "../../../services/adminService";
import { notify } from "../../../store/useToastStore";
import {
  DEFAULT_RANGE,
  DailyTrendChart,
  DateRangeFilter,
  describeRange,
  rangeToParams,
  exportElementToPdf,
} from "../../../features/reports";

/**
 * Reports Page (ข้อ 31, 32): รายงานและสถิติจากข้อมูลจริง
 * - เลือกช่วงวันที่ได้ (วันนี้ / 7 วัน / 30 วัน / กำหนดเอง) ทุกตัวเลขและกราฟเปลี่ยนตามช่วง
 * - API: GET /api/v1/admin/reports/summary และ /api/v1/admin/reports/export (CSV)
 * - PDF: สร้างไฟล์ด้วย jsPDF + html2canvas-pro แล้วดาวน์โหลดทันที (features/reports/exportPdf.js)
 */
function Reports() {
  const [range, setRange] = useState(DEFAULT_RANGE);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const reportRef = useRef(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError("");
    adminService
      .getReportsSummary(rangeToParams(range))
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((err) => {
        if (active) {
          setReport(null);
          setError(err.response?.data?.message || "โหลดรายงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range.range, range.start, range.end]);

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const filename = await adminService.downloadReportCsv(rangeToParams(range));
      notify.show("success", `ดาวน์โหลด ${filename} แล้ว`);
    } catch (err) {
      notify.show("error", err.response?.data?.message || "ส่งออก CSV ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const filename = `elearning-report_${report?.start || "report"}_${report?.end || ""}.pdf`.replace("_.pdf", ".pdf");
      await exportElementToPdf(reportRef.current, filename);
      notify.show("success", `ดาวน์โหลด ${filename} แล้ว`);
    } catch (err) {
      console.error("Export PDF failed:", err);
      notify.show("error", "ส่งออก PDF ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const generatedAt = report?.generatedAt
    ? new Date(report.generatedAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })
    : "";

  return (
    <div ref={reportRef} className="space-y-6 report-print bg-[#F7F8F7]">
      <ReportsHeader
        onExportCsv={handleExportCsv}
        onExportPdf={handleExportPdf}
        isExporting={isExporting}
        isExportingPdf={isExportingPdf}
        disabled={isLoading || !report}
      />

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="text-xs text-[#6B7773]">
          <p className="font-bold text-[#26332F] text-sm">ช่วงวันที่: {describeRange(range)}</p>
          {generatedAt && <p className="mt-0.5">ข้อมูล ณ {generatedAt}</p>}
        </div>
        <div className="print:hidden">
          <DateRangeFilter value={range} onChange={setRange} showCaption={false} />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}

      <ReportsMetricsSection metrics={report?.metrics} isLoading={isLoading} />

      <div className="break-inside-avoid">
        <DailyTrendChart series={report?.series || []} isLoading={isLoading} title="กิจกรรมรายวัน" />
      </div>

      <PopularCoursesSection courses={report?.courses || []} isLoading={isLoading} />
    </div>
  );
}

export default Reports;
