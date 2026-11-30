import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { LuSave, LuRotateCcw, LuInfo, LuSlidersHorizontal, LuPlus } from "react-icons/lu";
import CourseFormModal from "../../../features/courses/components/CourseFormModal";
import CourseManageTabs from "../../../features/courses/components/CourseManageTabs";
import { getCourseIcon } from "../../../features/courses/utils/courseIcons";
import classroomService from "../../../services/classroomService";
import { notify } from "../../../store/useToastStore";
import SchoolAccessPicker, {
  EMPTY_SCHOOL_ACCESS,
  normalizeSchoolAccess,
  schoolAccessError,
} from "../../../features/courses/components/SchoolAccessPicker";
import LearnersPanel from "./components/LearnersPanel";
import GrantedSchoolsList from "./components/GrantedSchoolsList";

// ======================================================
// CourseAccess — หน้า "สิทธิ์และผู้เรียน" ของคอร์ส (Phase 2, Mockup หน้า 4–5)
// แท็บ 1 สิทธิ์โรงเรียน: แก้โรงเรียน/ระดับชั้นที่เข้าได้ (โหลดค่าที่บันทึกไว้เดิม)
//   - คอร์สแบบ "เลือกเฉพาะโรงเรียน" แสดงเป็นรายการ (GrantedSchoolsList, Mockup หน้า 4)
//   - "เปลี่ยนรูปแบบสิทธิ์" เปิด SchoolAccessPicker เต็มรูปแบบ (สลับทุกโรงเรียน/ค้นหาเลือกหลายแห่ง)
// แท็บ 2 ผู้เรียน (รายบุคคล): ดูว่าใครเข้าได้เพราะอะไร เพิ่มรายคน / ยกเว้น / คืนสิทธิ์
// ใช้ได้เฉพาะผู้สอนเจ้าของคอร์สและผู้ดูแลระบบ (Backend ตรวจสิทธิ์ซ้ำทุกครั้ง)
// ======================================================


function CourseAccess() {
  const { classroomId } = useParams();
  const [params] = useSearchParams();
  const tab = params.get("tab") === "learners" ? "learners" : "schools";

  const [course, setCourse] = useState(null);
  const [saved, setSaved] = useState(EMPTY_SCHOOL_ACCESS);
  const [draft, setDraft] = useState(EMPTY_SCHOOL_ACCESS);
  const [options, setOptions] = useState({ schools: [], grades: [] });
  const [advanced, setAdvanced] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [courseRes, accessRes, optionRes] = await Promise.all([
        classroomService.getClassroom(classroomId),
        classroomService.getSchoolAccess(classroomId),
        classroomService.getSchoolAccessOptions(),
      ]);
      setOptions({ schools: optionRes.schools || [], grades: optionRes.grades || [] });
      setCourse(courseRes.classroom || courseRes.course);
      const value = normalizeSchoolAccess(accessRes);
      setSaved(value);
      setDraft(value);
    } catch (err) {
      setLoadError(err.response?.data?.message || "โหลดข้อมูลสิทธิ์ของคอร์สไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [classroomId]);

  useEffect(() => {
    load();
  }, [load]);

  // แก้ไขข้อมูลคอร์สจากปุ่มบนหัวการ์ด (ใช้ CourseFormModal เดิม) แล้วโหลดหน้าใหม่
  const updateCourse = async (payload) => {
    setEditSaving(true);
    setEditError("");
    try {
      await classroomService.updateClassroom(classroomId, payload);
      setEditOpen(false);
      notify.success("แก้ไขข้อมูลคอร์สสำเร็จ");
      load();
    } catch (err) {
      setEditError(err.response?.data?.message || "แก้ไขไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setEditSaving(false);
    }
  };

  const dirty = useMemo(() => JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft]);

  const save = async () => {
    setTried(true);
    if (schoolAccessError(draft)) return;
    setSaving(true);
    try {
      const res = await classroomService.updateSchoolAccess(classroomId, draft);
      const value = normalizeSchoolAccess(res.school_access);
      setSaved(value);
      setDraft(value);
      setTried(false);
      setAdvanced(false);
      notify.success(res.message || "บันทึกสิทธิ์โรงเรียนแล้ว");
    } catch (err) {
      notify.error(err.response?.data?.message || "บันทึกสิทธิ์โรงเรียนไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const CourseIcon = getCourseIcon(course?.icon);
  const subtitle = [course?.description, course?.category_name && `หมวด ${course.category_name}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <nav aria-label="breadcrumb" className="text-xs text-[#6B7773]">
        <Link to="/classrooms" className="hover:text-[#004643]">จัดการคอร์สเรียน</Link>
        <span className="mx-1.5">›</span>
        <Link to="/classrooms?view=mine" className="hover:text-[#004643]">คอร์สของฉัน</Link>
        <span className="mx-1.5">›</span>
        <span className="font-bold text-[#004643]">{course?.title || "..."}</span>
      </nav>

      <div className="flex flex-col gap-4 rounded-3xl border border-[#E5E9E7] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:p-6">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#004643] text-white">
          <CourseIcon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-black text-[#26332F]">{course?.title || "กำลังโหลดคอร์ส..."}</h1>
          {subtitle && <p className="line-clamp-1 text-sm text-[#6B7773]">{subtitle}</p>}
        </div>
        {course && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEditError("");
                setEditOpen(true);
              }}
              className="rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-sm font-bold text-[#26332F] hover:bg-gray-50 cursor-pointer"
            >
              แก้ไขข้อมูลคอร์ส
            </button>
            <Link
              to={`/classrooms/${classroomId}/manage`}
              className="inline-flex items-center gap-1 rounded-xl bg-[#004643] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#00332f]"
            >
              <LuPlus className="h-4 w-4" aria-hidden="true" />
              สร้างบทเรียน
            </Link>
          </div>
        )}
      </div>

      <CourseManageTabs classroomId={classroomId} active={tab} />

      {loadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700">{loadError}</div>
      )}

      {!loadError && tab === "schools" && (
        <section className="space-y-4 rounded-3xl border border-[#E5E9E7] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-black text-[#26332F]">โรงเรียนที่ได้รับอนุญาต</h2>
              <p className="text-xs text-[#6B7773]">
                รูปแบบสิทธิ์: {draft.mode === "selected" ? "เลือกเฉพาะโรงเรียนที่ต้องการ" : "อนุญาตทุกโรงเรียน"}
                {dirty ? " (ยังไม่บันทึก)" : " (โหลดจากค่าที่บันทึกไว้เดิม)"}
              </p>
              {!loading && (
                <button
                  type="button"
                  onClick={() => setAdvanced((v) => !v)}
                  aria-expanded={advanced}
                  className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#004643] underline cursor-pointer"
                >
                  <LuSlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  {advanced ? "กลับไปมุมมองรายการ" : "เปลี่ยนรูปแบบสิทธิ์ / ค้นหาเลือกหลายโรงเรียน"}
                </button>
              )}
            </div>
            <div className="rounded-2xl bg-[#ABD1C6]/20 px-5 py-3 text-right">
              <p className="text-xs text-[#6B7773]">จำนวนโรงเรียนที่ได้รับสิทธิ์</p>
              <p className="text-2xl font-black text-[#004643]">
                {draft.mode === "selected" ? `${draft.schools.length} โรงเรียน` : "ทุกโรงเรียน"}
              </p>
            </div>
          </div>
          {loading ? (
            <p className="text-sm text-[#6B7773]">กำลังโหลด...</p>
          ) : advanced || draft.mode !== "selected" ? (
            <SchoolAccessPicker value={draft} onChange={setDraft} showError={tried} />
          ) : (
            <GrantedSchoolsList value={draft} onChange={setDraft} options={options} />
          )}
          {dirty && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
              <span className="text-sm font-semibold text-amber-900">มีการเปลี่ยนแปลงที่ยังไม่บันทึก</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(saved);
                    setTried(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-gray-50 cursor-pointer"
                >
                  <LuRotateCcw className="h-4 w-4" aria-hidden="true" />
                  ยกเลิกการเปลี่ยนแปลง
                </button>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#00332f] disabled:opacity-50 cursor-pointer"
                >
                  <LuSave className="h-4 w-4" aria-hidden="true" />
                  {saving ? "กำลังบันทึก..." : "บันทึกสิทธิ์"}
                </button>
              </div>
            </div>
          )}
          <p className="flex items-start gap-1.5 text-xs text-[#6B7773]">
            <LuInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            การแก้ไขสิทธิ์หรือระดับชั้นจะบันทึกเฉพาะโรงเรียนของคอร์สนี้ ไม่เปลี่ยนสิทธิ์ของคอร์สอื่น และไม่กระทบโรงเรียนอื่น ·
            เพิ่มหรือนำนักเรียนออกเป็นรายคนได้ที่แท็บ “ผู้เรียน (รายบุคคล)”
          </p>
        </section>
      )}

      {!loadError && tab === "learners" && <LearnersPanel classroomId={classroomId} />}

      <CourseFormModal
        isOpen={editOpen}
        mode="edit"
        course={course}
        onClose={() => setEditOpen(false)}
        onSubmit={updateCourse}
        isSubmitting={editSaving}
        error={editError}
      />
    </div>
  );
}

export default CourseAccess;
