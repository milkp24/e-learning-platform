import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import classroomService from "../../../services/classroomService";
import useAuthStore from "../../../store/useAuthStore";
import SchoolAccessPicker, {
  EMPTY_SCHOOL_ACCESS,
  schoolAccessError,
  summarizeSchoolAccess,
} from "../../../features/courses/components/SchoolAccessPicker";
import { getCreateOptions } from "../../../features/courses/components/CourseFormModal/CourseFormModal";
import { COURSE_ICONS } from "../../../features/courses/utils/courseIcons";

// ======================================================
// CourseCreate — สร้างคอร์สเรียนแบบหน้าเดียว (Mockup หน้า 3)  /classrooms/new
// ซ้าย: ข้อมูลพื้นฐาน (ชื่อ*, รายละเอียด, หมวดหมู่*, ไอคอน, สร้างแบบร่าง/เผยแพร่)
//       + กำหนดสิทธิ์โรงเรียน (SchoolAccessPicker เดิม)
// ขวา: สรุปก่อนบันทึก + "บันทึกและสร้างบทเรียนต่อ" → /classrooms/:id/manage
// รูปปก / การมองเห็น ตั้งเพิ่มได้ที่ "แก้ไขข้อมูลคอร์ส" (ค่าเริ่มต้น: ไม่มีรูปปก, สาธารณะ)
// ผู้สร้างได้: ผู้สอน / Admin / Super Admin (Backend ตรวจซ้ำ)
// ======================================================

const NEW_CATEGORY = "__new__";

const inputCls = (bad) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-sm text-[#26332F] placeholder-[#6B7773]/70 focus:outline-none transition ${
    bad ? "border-rose-400 ring-1 ring-rose-400" : "border-[#E5E9E7] focus:border-[#ABD1C6]"
  }`;

function SummaryRow({ label, value, accent = false }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-[#6B7773]">{label}</p>
      <p className={`text-sm font-bold break-words ${accent ? "text-[#004643]" : "text-[#26332F]"}`}>{value || "—"}</p>
    </div>
  );
}

function CourseCreate() {
  const navigate = useNavigate();
  const { hasRole, hasPermission } = useAuthStore();
  const canCreate = hasRole("admin") || hasRole("super_admin") || hasRole("instructor");
  const canPublish = hasPermission("courses.publish");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoryChoice, setCategoryChoice] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [icon, setIcon] = useState("");
  const [status, setStatus] = useState("draft");
  const [schoolAccess, setSchoolAccess] = useState(EMPTY_SCHOOL_ACCESS);
  const [gradeOptions, setGradeOptions] = useState([]);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    classroomService
      .getCategories()
      .then((res) => !cancelled && setCategories((res.categories || []).map((c) => c.name)))
      .catch(() => !cancelled && setCategories([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryName = (categoryChoice === NEW_CATEGORY ? newCategory.trim() : categoryChoice) || "";
  const titleError = tried && !title.trim();
  const categoryError = tried && !categoryName;
  const accessError = schoolAccessError(schoolAccess);

  const submit = async () => {
    setTried(true);
    setError("");
    if (!title.trim() || !categoryName || accessError) {
      setError("กรุณากรอกข้อมูลที่มีเครื่องหมาย * และกำหนดสิทธิ์โรงเรียนให้ครบ");
      return;
    }
    setSaving(true);
    try {
      const res = await classroomService.createClassroom({
        title: title.trim(),
        description: description.trim() || null,
        category_name: categoryName,
        icon: icon || null,
        status,
        visibility: "public",
        school_access: schoolAccess,
      });
      const created = res?.classroom || res?.course || res;
      const newId = created?.classroom_id || created?.id;
      if (newId) {
        navigate(`/classrooms/${newId}/manage`, { replace: true, state: { notice: res?.message } });
      } else {
        navigate("/classrooms?view=mine");
      }
    } catch (err) {
      setError(err.response?.data?.message || "สร้างคอร์สไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่");
    } finally {
      setSaving(false);
    }
  };

  if (!canCreate) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-[16px] border border-rose-200 bg-rose-50 p-5 text-sm font-bold text-rose-700">
          บัญชีนี้ไม่มีสิทธิ์สร้างคอร์สเรียน
        </div>
      </div>
    );
  }

  const statusLabel = getCreateOptions(canPublish).find((o) => o.key === status)?.label;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
      <nav aria-label="breadcrumb" className="text-xs text-[#6B7773]">
        <Link to="/classrooms" className="hover:text-[#004643]">จัดการคอร์สเรียน</Link>
        <span className="mx-1.5">›</span>
        <span className="font-bold text-[#004643]">สร้างคอร์สใหม่</span>
      </nav>

      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#26332F]">สร้างคอร์สเรียน</h1>
          <span className="rounded-full bg-[#ABD1C6]/30 px-3 py-1 text-xs font-bold text-[#004643]">ขั้นตอนเดียว</span>
        </div>
        <p className="text-sm text-[#6B7773]">กรอกข้อมูลคอร์สและกำหนดโรงเรียนที่มีสิทธิ์เข้าเรียนในหน้าเดียว</p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          {/* ข้อมูลพื้นฐาน */}
          <section className="space-y-5 rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs sm:p-6">
            <h2 className="text-lg font-black text-[#26332F]">ข้อมูลพื้นฐานของคอร์ส</h2>

            <div className="space-y-2">
              <label htmlFor="course-title" className="block text-sm font-bold text-[#26332F]">
                ชื่อคอร์ส <span className="text-rose-600">*</span>
              </label>
              <input
                id="course-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น พื้นฐานการเขียนโปรแกรม"
                maxLength={255}
                autoFocus
                aria-invalid={titleError}
                className={inputCls(titleError)}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="course-desc" className="block text-sm font-bold text-[#26332F]">รายละเอียดคอร์ส</label>
              <textarea
                id="course-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="อธิบายเนื้อหาและกลุ่มเป้าหมายของคอร์สโดยย่อ"
                maxLength={5000}
                className={inputCls(false)}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="course-category" className="block text-sm font-bold text-[#26332F]">
                  หมวดหมู่คอร์ส <span className="text-rose-600">*</span>
                </label>
                <select
                  id="course-category"
                  value={categoryChoice}
                  onChange={(e) => setCategoryChoice(e.target.value)}
                  aria-invalid={categoryError && categoryChoice !== NEW_CATEGORY}
                  className={`${inputCls(categoryError && categoryChoice !== NEW_CATEGORY)} cursor-pointer`}
                >
                  <option value="">เลือกหมวดหมู่</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value={NEW_CATEGORY}>+ เพิ่มหมวดหมู่ใหม่</option>
                </select>
                {categoryChoice === NEW_CATEGORY && (
                  <input
                    aria-label="ชื่อหมวดหมู่ใหม่"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="พิมพ์ชื่อหมวดหมู่ใหม่ เช่น Robotics"
                    maxLength={100}
                    aria-invalid={categoryError}
                    className={inputCls(categoryError)}
                  />
                )}
              </div>

              <fieldset className="space-y-2">
                <legend className="mb-2 block text-sm font-bold text-[#26332F]">สร้างคอร์สแบบ</legend>
                <div className="grid grid-cols-2 gap-2">
                  {getCreateOptions(canPublish).map((opt) => {
                    const on = status === opt.key;
                    return (
                      <label
                        key={opt.key}
                        title={opt.hint}
                        className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm font-bold transition ${
                          on ? "border-[#004643] bg-[#ABD1C6]/20 text-[#004643] ring-1 ring-[#004643]" : "border-[#E5E9E7] text-[#26332F] hover:border-[#ABD1C6]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="course-status"
                          value={opt.key}
                          checked={on}
                          onChange={() => setStatus(opt.key)}
                          className="sr-only"
                        />
                        {opt.label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            <fieldset className="space-y-2">
              <legend className="mb-2 block text-sm font-bold text-[#26332F]">
                ไอคอนคอร์ส <span className="font-normal text-[#6B7773]">(ไม่บังคับ)</span>
              </legend>
              <div role="radiogroup" aria-label="ไอคอนคอร์ส" className="flex flex-wrap gap-2">
                {COURSE_ICONS.map(({ key, label, Icon }) => {
                  const on = icon === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={label}
                      title={label}
                      onClick={() => setIcon(on ? "" : key)}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                        on ? "border-[#004643] bg-[#004643] text-white" : "border-[#E5E9E7] bg-white text-[#6B7773] hover:border-[#ABD1C6] hover:text-[#004643]"
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </section>

          {/* สิทธิ์โรงเรียน */}
          <section className="space-y-4 rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs sm:p-6">
            <div>
              <h2 className="text-lg font-black text-[#26332F]">กำหนดสิทธิ์โรงเรียน</h2>
              <p className="text-sm text-[#6B7773]">เลือกโรงเรียนที่สามารถเข้าถึงคอร์สเรียนนี้</p>
            </div>
            <SchoolAccessPicker
              value={schoolAccess}
              onChange={setSchoolAccess}
              showError={tried}
              onOptionsLoaded={(o) => setGradeOptions(o.grades)}
            />
          </section>
        </div>

        {/* สรุปก่อนบันทึก */}
        <aside className="space-y-4 rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs lg:sticky lg:top-4">
          <h2 className="text-lg font-black text-[#26332F]">สรุปก่อนบันทึก</h2>
          <SummaryRow label="ชื่อคอร์ส" value={title.trim()} />
          <SummaryRow label="หมวดหมู่" value={categoryName} />
          <SummaryRow label="สร้างแบบ" value={statusLabel} />
          <SummaryRow
            label="สิทธิ์โรงเรียน"
            value={
              accessError
                ? "ยังไม่ได้เลือกโรงเรียน"
                : summarizeSchoolAccess(schoolAccess, gradeOptions)
            }
            accent={!accessError}
          />
          <p className="rounded-xl bg-[#FAFAFA] p-3.5 text-xs leading-relaxed text-[#6B7773]">
            หลังบันทึก ระบบจะพาไปหน้าสร้างบทเรียนของคอร์สนี้ได้ทันที และกลับมาแก้ไขสิทธิ์ได้จากแท็บ “สิทธิ์โรงเรียน”
            ของคอร์ส · รูปปกและการมองเห็นตั้งเพิ่มได้ที่ “แก้ไขข้อมูลคอร์ส”
          </p>
          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="w-full rounded-xl bg-[#004643] px-4 py-3 text-sm font-bold text-white hover:bg-[#00332f] disabled:opacity-50 cursor-pointer"
          >
            {saving ? "กำลังบันทึก..." : "บันทึกและสร้างบทเรียนต่อ"}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-3 text-sm font-bold text-[#26332F] hover:bg-gray-50 cursor-pointer"
          >
            ยกเลิก
          </button>
        </aside>
      </div>
    </div>
  );
}

export default CourseCreate;
