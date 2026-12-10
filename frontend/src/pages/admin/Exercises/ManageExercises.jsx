import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  LuPlus,
  LuSearch,
  LuPencil as LuEdit3,
  LuTrash2,
  LuExternalLink,
  LuClock,
  LuAward,
  LuLayers,
  LuFilter,
  LuCircleCheck as LuCheckCircle2,
  LuCircleX as LuXCircle,
  LuFileText,
} from "react-icons/lu";
import { LuTriangleAlert as LuAlertTriangle } from "react-icons/lu";
import exerciseService from "../../../features/exercises/services/exerciseService";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import { notify } from "../../../store/useToastStore";

/**
 * ManageExercises Page Component (PHASE 2.9)
 * หน้ารายการและจัดการแบบฝึกหัดสำหรับ Instructor และ Admin
 * เชื่อมต่อกับ Backend RESTful API จริง (/api/v1/exercises)
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
// สถานะคอร์สที่ไม่ใช่ "เผยแพร่แล้ว": ฉบับร่าง/รอตรวจ ผู้เรียนเข้าไม่ได้ / เก็บถาวร เข้าได้เฉพาะผู้เรียนเดิม
const COURSE_STATUS_LABEL = {
  draft: "คอร์สฉบับร่าง",
  pending: "คอร์สรอตรวจสอบ",
  archived: "คอร์สเก็บถาวร",
};
// ไม่มีข้อมูลสถานะคอร์ส (เช่น แบบฝึกหัดไม่ผูกบท) ถือว่าไม่ต้องเตือน
const isCourseOpen = (ex) => !ex.course_status || ex.course_status === "active";

function ManageExercises() {
  const navigate = useNavigate();
  // ผู้ดูแลอยู่ใต้ /admin ส่วนอาจารย์อยู่ใต้ /instructor
  const basePath = useLocation().pathname.startsWith("/admin") ? "/admin/exercises" : "/instructor/exercises";

  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [lessonFilter, setLessonFilter] = useState("all");

  // State สำหรับการลบแบบฝึกหัด
  const [deletingExercise, setDeletingExercise] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // โหลดรายการแบบฝึกหัดทั้งหมดจาก Backend
  const loadExercises = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await exerciseService.getExercises({ scope: "manage" });
      setExercises(data.exercises || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "ไม่สามารถโหลดรายการแบบฝึกหัดได้"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExercises();
  }, [loadExercises]);

  // ลบแบบฝึกหัด
  const handleDeleteExercise = async () => {
    if (!deletingExercise) return;
    setIsDeleting(true);
    try {
      await exerciseService.deleteExercise(deletingExercise.exercise_id);
      setDeletingExercise(null);
      await loadExercises();
    } catch (err) {
      notify.error(err.response?.data?.message || "ไม่สามารถลบแบบฝึกหัดได้");
    } finally {
      setIsDeleting(false);
    }
  };

  // กรองรายการ
  // ตัวเลือกหลักสูตรและบทเรียนจากแบบฝึกหัดที่ผู้ใช้จัดการได้ (Phase 2 หน้าจัดการแบบฝึกหัด 1.1)
  const courseOptions = [...new Map(
    exercises.filter((e) => e.course_id).map((e) => [e.course_id, e.course_title || "-"])
  ).entries()];
  const lessonOptions = [...new Map(
    exercises
      .filter((e) => courseFilter === "all" || e.course_id === courseFilter)
      .map((e) => [e.lesson_id, `${e.lesson_sequence_no ? `บทที่ ${e.lesson_sequence_no}: ` : ""}${e.lesson_title || "-"}`])
  ).entries()];

  const filteredExercises = exercises.filter((ex) => {
    const term = search.trim().toLowerCase();
    const text = `${ex.title || ""} ${ex.instructions || ""} ${ex.course_title || ""} ${ex.lesson_title || ""}`.toLowerCase();
    if (term && !text.includes(term)) return false;
    if (statusFilter !== "all" && ex.status !== statusFilter) return false;
    if (courseFilter !== "all" && ex.course_id !== courseFilter) return false;
    if (lessonFilter !== "all" && ex.lesson_id !== lessonFilter) return false;
    return true;
  });

  // คำนวณ Metrics สถิติ
  const totalExercises = exercises.length;
  // "พร้อมสำหรับผู้เรียน" นับเฉพาะแบบฝึกหัดที่เผยแพร่แล้ว และคอร์สเปิดอยู่ (คอร์สเก็บถาวร/ฉบับร่าง ผู้เรียนยังเข้าไม่ได้)
  const publishedCount = exercises.filter((e) => e.status === "published").length;
  const learnerReadyCount = exercises.filter((e) => e.status === "published" && isCourseOpen(e)).length;
  const draftCount = exercises.filter((e) => e.status === "draft").length;

  return (
    <div className="space-y-6 font-sans text-[#26332F] max-w-7xl mx-auto">
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E9E7] pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7773]">
            การจัดการการเรียนรู้
          </span>
          <h1 className="text-2xl font-black text-[#26332F]">
            จัดการแบบฝึกหัดเชิงโต้ตอบ (Interactive Exercises)
          </h1>
          <p className="text-xs text-[#6B7773] mt-0.5">
            สร้างและดูแลแบบฝึกหัด กิจกรรมเติมโค้ด ดีบักโค้ด และภารกิจประจำบทเรียน
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`${basePath}/new`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#ABD1C6] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#26332F] hover:bg-[#9cc4b9] transition cursor-pointer shadow-xs"
          >
            <LuPlus className="h-4 w-4" />
            <span>สร้างแบบฝึกหัดใหม่</span>
          </Link>
        </div>
      </div>

      {/* 2. Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
          <span className="text-xs font-bold text-[#6B7773]">แบบฝึกหัดทั้งหมด</span>
          <div className="mt-1 font-mono text-2xl font-black text-[#26332F]">
            {totalExercises}
          </div>
          <span className="text-[11px] text-[#6B7773]">รายการในระบบ</span>
        </div>

        <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
          <span className="text-xs font-bold text-[#6B7773]">เผยแพร่แล้ว (Published)</span>
          <div className="mt-1 font-mono text-2xl font-black text-emerald-700">
            {publishedCount}
          </div>
          <span className="text-[11px] text-[#6B7773]">
            {learnerReadyCount === publishedCount
              ? "พร้อมสำหรับผู้เรียน"
              : `พร้อมสำหรับผู้เรียน ${learnerReadyCount} (อีก ${publishedCount - learnerReadyCount} อยู่ในคอร์สที่ไม่ได้เปิดรับผู้เรียนใหม่)`}
          </span>
        </div>

        <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
          <span className="text-xs font-bold text-[#6B7773]">ฉบับร่าง (Draft)</span>
          <div className="mt-1 font-mono text-2xl font-black text-[#6B7773]">
            {draftCount}
          </div>
          <span className="text-[11px] text-[#6B7773]">ยังไม่เผยแพร่</span>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-[#E5E9E7] bg-white p-3 shadow-xs">
        <div className="relative w-full sm:w-80">
          <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7773]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อแบบฝึกหัด หลักสูตร หรือบทเรียน..."
            className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] pl-9 pr-3 py-2 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <LuFilter className="h-4 w-4 text-[#6B7773]" />
          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setLessonFilter("all");
            }}
            aria-label="กรองตามหลักสูตร"
            className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          >
            <option value="all">ทุกหลักสูตร</option>
            {courseOptions.map(([id, title]) => (
              <option key={id} value={id}>{title}</option>
            ))}
          </select>
          <select
            value={lessonFilter}
            onChange={(e) => setLessonFilter(e.target.value)}
            aria-label="กรองตามบทเรียน"
            className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          >
            <option value="all">ทุกบทเรียน</option>
            {lessonOptions.map(([id, title]) => (
              <option key={id} value={id}>{title}</option>
            ))}
          </select>
          <select
            aria-label="กรองตามสถานะ"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          >
            <option value="all">สถานะทั้งหมด</option>
            <option value="published">เผยแพร่แล้ว</option>
            <option value="draft">ฉบับร่าง</option>
            <option value="archived">เก็บถาวร</option>
          </select>
        </div>
      </div>

      {/* 4. Exercises Table / List */}
      {loading ? (
        <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#ABD1C6] border-t-[#26332F]" />
          <p className="text-xs sm:text-sm font-semibold text-[#6B7773]">
            กำลังโหลดรายการแบบฝึกหัด...
          </p>
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center text-rose-800 space-y-2">
          <LuAlertTriangle className="h-6 w-6 mx-auto" />
          <p className="font-bold text-sm">{error}</p>
        </div>
      ) : filteredExercises.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E9E7] bg-white p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ABD1C6]/30 text-[#004643]">
            <LuLayers className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-[#26332F]">
            ไม่พบแบบฝึกหัด
          </h3>
          <p className="text-xs text-[#6B7773] max-w-sm mx-auto">
            {search
              ? "ไม่พบแบบฝึกหัดที่ตรงกับคำค้นหาของคุณ ลองเปลี่ยนคำค้นหา"
              : "ยังไม่มีแบบฝึกหัดในระบบ เริ่มต้นสร้างแบบฝึกหัดแรกของคุณเลย"}
          </p>
          <Link
            to={`${basePath}/new`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#ABD1C6] px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9] transition shadow-2xs"
          >
            <LuPlus className="h-4 w-4" />
            <span>สร้างแบบฝึกหัดใหม่</span>
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E5E9E7] bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E9E7] bg-[#FAFAFA] text-[#6B7773] uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-5 py-3.5">ชื่อแบบฝึกหัด</th>
                <th className="px-4 py-3.5">หลักสูตร / บทเรียน</th>
                <th className="px-4 py-3.5 text-center">คะแนนเต็ม</th>
                <th className="px-4 py-3.5 text-center">เวลา / ครั้ง</th>
                <th className="px-4 py-3.5">ผลการทำ</th>
                <th className="px-4 py-3.5 text-center">สถานะ</th>
                <th className="px-5 py-3.5 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9E7]/60 text-[#26332F]">
              {filteredExercises.map((ex) => (
                <tr
                  key={ex.exercise_id}
                  className="hover:bg-[#FAFAFA] transition"
                >
                  <td className="px-5 py-4">
                    <div className="font-bold text-sm text-[#26332F]">
                      {ex.title}
                    </div>
                    {ex.instructions && (
                      <p className="text-[11px] text-[#6B7773] line-clamp-1 max-w-xs sm:max-w-md mt-0.5">
                        {ex.instructions}
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-[#6B7773]">
                      <span>เนื้อหา: {(ex.contents_data || []).length}</span>
                      <span>•</span>
                      <span>กิจกรรม: {(ex.activities_data || []).length}</span>
                      <span>•</span>
                      <span>Checklist: {(ex.checklists_data || []).length}</span>
                    </div>
                  </td>

                  <td className="px-4 py-4 text-[11px]">
                    <div className="font-semibold text-[#26332F]">{ex.course_title || "-"}</div>
                    {!isCourseOpen(ex) && (
                      <span className="mt-0.5 inline-block rounded-full border border-gray-300 bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-700">
                        {COURSE_STATUS_LABEL[ex.course_status] || ex.course_status}
                      </span>
                    )}
                    <div className="text-[#6B7773]">
                      {ex.lesson_sequence_no ? `บทที่ ${ex.lesson_sequence_no}: ` : ""}
                      {ex.lesson_title || "-"}
                    </div>
                  </td>

                  <td className="px-4 py-4 text-center">
                    <div className="font-mono font-bold">{ex.total_score}</div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-800">
                      <LuAward className="h-3 w-3" />+{ex.xp_reward} XP
                    </span>
                  </td>

                  <td className="px-4 py-4 text-center text-[11px] text-[#6B7773]">
                    <div>{ex.time_limit > 0 ? `${ex.time_limit} นาที` : "ไม่จำกัดเวลา"}</div>
                    <div className="text-[10px]">
                      {ex.max_attempts ? `${ex.max_attempts} ครั้ง` : "ไม่จำกัดครั้ง"}
                    </div>
                  </td>

                  <td className="px-4 py-4 text-[11px] whitespace-nowrap">
                    <div className="text-[#26332F]">ส่ง {ex.stats?.submissions ?? 0} ครั้ง · ผู้เรียน {ex.stats?.learners ?? 0} คน</div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="text-emerald-700">ผ่าน {ex.stats?.passed ?? 0} คน</span>
                      <span className="text-rose-700">ไม่ผ่าน {ex.stats?.failed ?? 0} คน</span>
                    </div>
                  </td>

                  <td className="px-4 py-4 text-center">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        ex.status === "published"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {ex.status === "published" ? "เผยแพร่แล้ว" : ex.status === "draft" ? "ฉบับร่าง" : ex.status === "archived" ? "เก็บถาวร" : ex.status}
                    </span>
                    {ex.status === "published" && !isCourseOpen(ex) && (
                      <div className="mt-1 text-[10px] font-semibold text-amber-800">
                        {ex.course_status === "archived"
                          ? "เฉพาะผู้เรียนเดิมของคอร์ส (คอร์สเก็บถาวร)"
                          : "ผู้เรียนยังเข้าไม่ได้ (คอร์สยังไม่เผยแพร่)"}
                      </div>
                    )}
                  </td>

                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {/* View as Student */}
                      <Link
                        to={`/exercises/${ex.exercise_id}`}
                        target="_blank"
                        title="ดูในมุมมองผู้เรียน"
                        className="p-1.5 rounded-lg text-[#6B7773] hover:text-[#004643] hover:bg-[#ABD1C6]/20 transition"
                      >
                        <LuExternalLink className="h-4 w-4" />
                      </Link>

                      {/* Edit */}
                      <Link
                        to={`${basePath}/${ex.exercise_id}/edit`}
                        title="แก้ไขแบบฝึกหัด"
                        className="p-1.5 rounded-lg text-[#6B7773] hover:text-[#26332F] hover:bg-[#FAFAFA] transition"
                      >
                        <LuEdit3 className="h-4 w-4" />
                      </Link>

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => setDeletingExercise(ex)}
                        title="ลบแบบฝึกหัด"
                        className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <LuTrash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirmation Dialog for Deletion */}
      <ConfirmDialog
        isOpen={Boolean(deletingExercise)}
        onClose={() => setDeletingExercise(null)}
        onConfirm={handleDeleteExercise}
        title="ยืนยันการลบแบบฝึกหัด"
        message={`คุณต้องการลบแบบฝึกหัด "${deletingExercise?.title}" ใช่หรือไม่? ข้อมูลการตั้งค่าและประวัติทั้งหมดจะถูกลบถาวร`}
        requireText={deletingExercise?.title || ""}
        confirmText="ยืนยันการลบ"
        cancelText="ยกเลิก"
        confirmButtonClass="bg-rose-600 hover:bg-rose-700 text-white"
      />
    </div>
  );
}

export default ManageExercises;
