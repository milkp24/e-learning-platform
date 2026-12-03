import { COURSE_ICONS } from "../../utils/courseIcons";
import { useEffect, useRef, useState } from "react";
import { LuX, LuUpload, LuFilePen, LuSend, LuLoader, LuPlus } from "react-icons/lu";
import { classroomService } from "../../../../services/classroomService";
import { IMAGE_ACCEPT, mediaService, validateImageFile } from "../../../../services/mediaService";
import { resolveMediaUrl } from "../../../../utils/mediaUrl";
import { COURSE_VISIBILITY_OPTIONS } from "../../utils/courseVisibility";
import SchoolAccessPicker, {
  EMPTY_SCHOOL_ACCESS,
  normalizeSchoolAccess,
  schoolAccessError,
} from "../SchoolAccessPicker";

// ======================================================
// CourseFormModal — ฟอร์มสร้าง / แก้ไขคอร์ส (ใช้ร่วมกันทุกหน้า ทุกบทบาท)
// - mode="create": เลือกได้ว่าจะสร้างเป็นฉบับร่าง หรือเผยแพร่
//                   (ผู้ไม่มีสิทธิ์ courses.publish จะเห็นเป็น "ส่งตรวจก่อนเผยแพร่")
// - mode="edit":   แก้ชื่อ คำอธิบาย รูปปก (เปลี่ยนสถานะใช้ปุ่มสถานะบนการ์ด/ตาราง)
// ส่งเฉพาะฟิลด์ที่ Backend บันทึกจริง (ชื่อ, คำอธิบาย, หมวดหมู่, รูปปก, สถานะ, การมองเห็น)
// หมวดหมู่: เลือกหมวดที่มีอยู่ หรือกด "เพิ่มหมวดหมู่ใหม่" แล้วพิมพ์ชื่อ
//   ส่งเป็น category_name — Backend ใช้หมวดเดิมถ้าชื่อตรงกัน (ไม่สนตัวพิมพ์) หรือสร้างหมวดใหม่ให้
// การมองเห็น (ข้อ 1): สาธารณะ / จำกัดสิทธิ์ / ซ่อน ตั้งได้ทั้งตอนสร้างและแก้ไข
// รูปปก (ข้อ 22): เลือกรูปแล้วอัปโหลดขึ้นเซิร์ฟเวอร์ทันที เก็บแค่ที่อยู่ไฟล์ ไม่เก็บ Base64
//   ระหว่างอัปโหลดแสดงตัวอย่างจากไฟล์ในเครื่อง จึงไม่ต้องรอโหลดรูปซ้ำจากเซิร์ฟเวอร์
// สิทธิ์โรงเรียน (Phase 2): ทุกโรงเรียน หรือเลือกเฉพาะโรงเรียน + ระดับชั้น ตั้งได้ในขั้นตอนเดียวกับการสร้าง
//   โหมดแก้ไขโหลดค่าที่บันทึกไว้เดิมมาแสดง ส่งไปกับคอร์สเป็น school_access
// ======================================================

export function getCreateOptions(canPublish) {
  return [
    {
      key: "draft",
      label: "ฉบับร่าง",
      hint: "ยังไม่มีผู้เรียนเห็น ทำเนื้อหาให้เสร็จก่อนแล้วค่อยเผยแพร่",
      icon: LuFilePen,
    },
    canPublish
      ? {
          key: "active",
          label: "เผยแพร่ทันที",
          hint: "ผู้เรียนและผู้เยี่ยมชมเห็นคอร์สและลงทะเบียนได้เลย",
          icon: LuSend,
        }
      : {
          key: "active",
          label: "ส่งตรวจก่อนเผยแพร่",
          hint: "ส่งให้ผู้ดูแลตรวจสอบ คอร์สจะเผยแพร่เมื่อได้รับการอนุมัติ",
          icon: LuSend,
        },
  ];
}

const NEW_CATEGORY = "__new__";

const inputClass =
  "w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3.5 py-2.5 text-sm text-[#26332F] focus:border-[#ABD1C6] focus:bg-white focus:outline-none transition shadow-2xs";
const labelClass = "block text-xs font-bold uppercase tracking-wider text-[#26332F]";

function CourseFormModal({
  isOpen,
  mode = "create",
  course = null,
  onClose,
  onSubmit,
  isSubmitting = false,
  error = "",
  canPublish = false,
}) {
  const isEdit = mode === "edit";
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [status, setStatus] = useState("draft");
  const [visibility, setVisibility] = useState("public");
  // ต้องสอบแบบทดสอบท้ายบทให้ผ่านก่อนเข้าบทถัดไป (คอร์สใหม่เปิดไว้)
  const [requireQuizPass, setRequireQuizPass] = useState(true);
  const [icon, setIcon] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoryChoice, setCategoryChoice] = useState(""); // ชื่อหมวดที่เลือก, "" = ไม่ระบุ, NEW_CATEGORY = เพิ่มใหม่
  const [newCategory, setNewCategory] = useState("");
  const [previewError, setPreviewError] = useState(false);
  const [fileError, setFileError] = useState("");
  const [localPreview, setLocalPreview] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [schoolAccess, setSchoolAccess] = useState(EMPTY_SCHOOL_ACCESS);
  const [accessLoaded, setAccessLoaded] = useState(true);
  const [accessFailed, setAccessFailed] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const uploadSeq = useRef(0);
  const originalThumbnail = isEdit ? course?.thumbnail_url || course?.cover_image || "" : "";
  const originalCategory = isEdit ? course?.category_name || "" : "";

  // เปิดฟอร์มใหม่ทุกครั้ง: โหมดแก้ไขเติมค่าเดิม, โหมดสร้างล้างค่า (เริ่มที่ฉบับร่าง)
  useEffect(() => {
    if (!isOpen) return;
    setTitle(isEdit ? course?.title || "" : "");
    setDescription(isEdit ? course?.description || "" : "");
    setThumbnailUrl(isEdit ? course?.thumbnail_url || course?.cover_image || "" : "");
    setStatus("draft");
    setVisibility(isEdit ? course?.visibility || "public" : "public");
    setRequireQuizPass(isEdit ? Boolean(course?.require_quiz_pass) : true);
    setIcon(isEdit ? course?.icon || "" : "");
    setCategoryChoice(isEdit ? course?.category_name || "" : "");
    setNewCategory("");
    setPreviewError(false);
    setFileError("");
    setLocalPreview("");
    setIsUploading(false);
    setTriedSubmit(false);
    setSchoolAccess(EMPTY_SCHOOL_ACCESS);
    setAccessLoaded(!isEdit);
    setAccessFailed(false);
  }, [isOpen, isEdit, course]);

  // โหมดแก้ไข: โหลดสิทธิ์โรงเรียนที่บันทึกไว้เดิม (TC-06)
  useEffect(() => {
    if (!isOpen || !isEdit || !course) return undefined;
    const id = course.classroom_id || course.course_id || course.id;
    let cancelled = false;
    classroomService
      .getSchoolAccess(id)
      .then((res) => {
        if (!cancelled) setSchoolAccess(normalizeSchoolAccess(res));
      })
      .catch(() => {
        if (!cancelled) setAccessFailed(true);
      })
      .finally(() => {
        if (!cancelled) setAccessLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit, course]);

  // โหลดรายการหมวดหมู่ทุกครั้งที่เปิดฟอร์ม (หมวดที่เพิ่งเพิ่มจะขึ้นในครั้งถัดไป)
  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    classroomService
      .getCategories()
      .then((res) => {
        if (!cancelled) setCategories((res.categories || []).map((c) => c.name));
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // คืนหน่วยความจำของรูปตัวอย่างเมื่อเปลี่ยนรูปหรือปิดฟอร์ม
  useEffect(() => {
    if (!localPreview) return undefined;
    return () => URL.revokeObjectURL(localPreview);
  }, [localPreview]);

  if (!isOpen || (isEdit && !course)) return null;

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // เลือกไฟล์เดิมซ้ำได้
    if (!file) return;
    const invalid = validateImageFile(file);
    if (invalid) {
      setFileError(invalid);
      return;
    }
    setFileError("");
    setPreviewError(false);
    setLocalPreview(URL.createObjectURL(file));

    const seq = ++uploadSeq.current;
    setIsUploading(true);
    try {
      const res = await mediaService.uploadImage(file);
      if (seq !== uploadSeq.current) return; // ผู้ใช้เลือกรูปใหม่ระหว่างอัปโหลด
      setThumbnailUrl(res.relative_url || res.file_url);
    } catch (err) {
      if (seq !== uploadSeq.current) return;
      setLocalPreview("");
      setFileError(err.response?.data?.message || "อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      if (seq === uploadSeq.current) setIsUploading(false);
    }
  };

  const clearImage = () => {
    uploadSeq.current += 1;
    setIsUploading(false);
    setLocalPreview("");
    setThumbnailUrl("");
    setPreviewError(false);
    setFileError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setTriedSubmit(true);
    if (!title.trim() || isUploading || schoolAccessError(schoolAccess)) return;
    const isNewCategory = categoryChoice === NEW_CATEGORY;
    if (isNewCategory && !newCategory.trim()) return;
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      visibility,
      require_quiz_pass: requireQuizPass,
    };
    // ไอคอนคอร์ส: แก้ไขส่งเฉพาะเมื่อเปลี่ยน
    if (!isEdit || (icon || null) !== (course?.icon || null)) payload.icon = icon || null;
    // แก้ไขคอร์ส: ส่งรูปปกเฉพาะเมื่อเปลี่ยน (รูปเก่าที่เป็น Base64 จะได้ไม่ถูกปฏิเสธตอนบันทึกชื่อ)
    const cover = thumbnailUrl.trim() || null;
    if (!isEdit || cover !== (originalThumbnail || null)) payload.thumbnail_url = cover;
    if (!isEdit) payload.status = status;
    // ส่งสิทธิ์โรงเรียนเมื่อโหลดค่าเดิมเสร็จแล้ว (กันค่าว่างทับของเดิมตอนแก้ไข)
    if (accessLoaded && !accessFailed) payload.school_access = schoolAccess;
    const categoryName = (isNewCategory ? newCategory.trim() : categoryChoice) || null;
    if (!isEdit || categoryName !== (originalCategory || null)) payload.category_name = categoryName;
    onSubmit(payload);
  };

  const categoryOptions =
    categoryChoice && categoryChoice !== NEW_CATEGORY && !categories.includes(categoryChoice)
      ? [categoryChoice, ...categories]
      : categories;
  const needsNewCategoryName = categoryChoice === NEW_CATEGORY && !newCategory.trim();

  const isUploadedFile = thumbnailUrl.startsWith("/api/") || thumbnailUrl.startsWith("data:");
  const previewSrc = localPreview || resolveMediaUrl(thumbnailUrl);

  const submitLabel = isEdit
    ? isSubmitting
      ? "กำลังบันทึก..."
      : "บันทึกการแก้ไข"
    : isSubmitting
    ? "กำลังสร้างคอร์ส..."
    : "สร้างคอร์สและจัดการเนื้อหา →";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-form-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#E5E9E7] bg-white p-6 sm:p-7 shadow-2xl space-y-5 animate-fadeIn">
        <div className="flex items-center justify-between border-b border-[#E5E9E7] pb-3.5">
          <div>
            <h3 id="course-form-title" className="text-lg font-black text-[#26332F]">
              {isEdit ? "แก้ไขคอร์สเรียน" : "สร้างคอร์สเรียนใหม่"}
            </h3>
            <p className="text-xs text-[#6B7773] mt-0.5">
              {isEdit
                ? "แก้ไขข้อมูลที่แสดงบนการ์ดคอร์ส"
                : "กรอกข้อมูลคอร์ส แล้วเลือกว่าจะเก็บเป็นฉบับร่างหรือเผยแพร่"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B7773] hover:bg-gray-100 hover:text-[#26332F] transition cursor-pointer"
          >
            <LuX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="course-title" className={labelClass}>
              ชื่อคอร์ส <span className="text-rose-600">*</span>
            </label>
            <input
              id="course-title"
              type="text"
              required
              value={title}
              maxLength={255}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น IoT 101 — ภารกิจปลุกเมืองให้ฉลาด"
              className={`${inputClass} font-semibold`}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="course-description" className={labelClass}>
              คำอธิบาย
            </label>
            <textarea
              id="course-description"
              rows={3}
              value={description}
              maxLength={5000}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ผู้เรียนจะได้เรียนรู้อะไรจากคอร์สนี้"
              className={`${inputClass} resize-none`}
            />
          </div>

          {/* หมวดหมู่: เลือกหมวดเดิม หรือเพิ่มหมวดใหม่ */}
          <div className="space-y-1.5">
            <label htmlFor="course-category" className={labelClass}>
              หมวดหมู่
            </label>
            <select
              id="course-category"
              value={categoryChoice}
              onChange={(e) => {
                setCategoryChoice(e.target.value);
                if (e.target.value !== NEW_CATEGORY) setNewCategory("");
              }}
              className={`${inputClass} cursor-pointer`}
            >
              <option value="">— ไม่ระบุหมวดหมู่ —</option>
              {categoryOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value={NEW_CATEGORY}>+ เพิ่มหมวดหมู่ใหม่...</option>
            </select>
            {categoryChoice === NEW_CATEGORY && (
              <div className="flex items-center gap-2">
                <LuPlus className="h-4 w-4 shrink-0 text-[#004643]" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="ชื่อหมวดหมู่ใหม่"
                  autoFocus
                  value={newCategory}
                  maxLength={100}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="พิมพ์ชื่อหมวดหมู่ใหม่ เช่น Robotics"
                  className={inputClass}
                />
              </div>
            )}
            {categoryChoice === NEW_CATEGORY && (
              <p className="text-[11px] text-[#6B7773]">
                หมวดหมู่ใหม่จะถูกบันทึกพร้อมคอร์ส และเลือกใช้กับคอร์สอื่นได้ทันที
              </p>
            )}
          </div>

          {/* ไอคอนคอร์ส (แสดงบนหัวการ์ดหน้าคอร์ส) */}
          <fieldset className="space-y-2">
            <legend className={labelClass}>ไอคอนคอร์ส</legend>
            <div role="radiogroup" aria-label="ไอคอนคอร์ส" className="flex flex-wrap gap-2">
              {COURSE_ICONS.map(({ key, label, Icon }) => {
                const selected = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={label}
                    title={label}
                    onClick={() => setIcon(selected ? "" : key)}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                      selected
                        ? "border-[#004643] bg-[#004643] text-white"
                        : "border-[#E5E9E7] bg-white text-[#6B7773] hover:border-[#ABD1C6] hover:text-[#004643]"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6B7773]">
              {icon ? `เลือก: ${COURSE_ICONS.find((i) => i.key === icon)?.label} · กดซ้ำเพื่อยกเลิก` : "ไม่เลือก = ใช้ไอคอนเริ่มต้น"}
            </p>
          </fieldset>

          {/* สร้างใหม่: เลือกฉบับร่าง หรือเผยแพร่ / ส่งตรวจ ตามสิทธิ์ */}
          {!isEdit && (
          <fieldset className="space-y-2">
            <legend className={labelClass}>สร้างคอร์สแบบ</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {getCreateOptions(canPublish).map((opt) => {
                const key = opt.key;
                const Icon = opt.icon;
                const selected = status === key;
                return (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                      selected
                        ? "border-[#004643] bg-[#ABD1C6]/20 ring-1 ring-[#004643]"
                        : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="course-status"
                      value={key}
                      checked={selected}
                      onChange={() => setStatus(key)}
                      className="sr-only"
                    />
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        selected ? "bg-[#004643] text-white" : "bg-gray-100 text-[#6B7773]"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="space-y-0.5">
                      <span className="block text-sm font-bold text-[#26332F]">{opt.label}</span>
                      <span className="block text-xs text-[#6B7773]">{opt.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          )}

          {/* การมองเห็นคอร์สเมื่อเผยแพร่แล้ว (ข้อ 1) */}
          <fieldset className="space-y-2">
            <legend className={labelClass}>ใครเห็นคอร์สนี้ได้ (เมื่อเผยแพร่แล้ว)</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {COURSE_VISIBILITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = visibility === opt.key;
                return (
                  <label
                    key={opt.key}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition ${
                      selected
                        ? "border-[#004643] bg-[#ABD1C6]/20 ring-1 ring-[#004643]"
                        : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="course-visibility"
                      value={opt.key}
                      checked={selected}
                      onChange={() => setVisibility(opt.key)}
                      className="sr-only"
                    />
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? "text-[#004643]" : "text-[#6B7773]"}`}
                      aria-hidden="true"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-bold text-[#26332F]">{opt.label}</span>
                      <span className="block text-[11px] leading-snug text-[#6B7773]">{opt.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* ล็อกบทถัดไปจนกว่าจะสอบแบบทดสอบท้ายบทผ่าน */}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E5E9E7] bg-white p-3 hover:border-[#ABD1C6]">
            <input
              type="checkbox"
              checked={requireQuizPass}
              onChange={(e) => setRequireQuizPass(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#004643]"
            />
            <span className="space-y-0.5">
              <span className="block text-sm font-bold text-[#26332F]">ต้องสอบแบบทดสอบท้ายบทให้ผ่านก่อนเข้าบทถัดไป</span>
              <span className="block text-[11px] leading-snug text-[#6B7773]">
                ใช้เกณฑ์ผ่านที่ตั้งไว้ในแต่ละแบบทดสอบ บทที่ไม่มีแบบทดสอบไม่ได้รับผล ผู้เรียนที่ติดอยู่
                ปลดล็อกให้รายคนได้ในหน้า "ความก้าวหน้า &amp; คะแนน"
              </span>
            </span>
          </label>

          {/* สิทธิ์โรงเรียน / ระดับชั้น (Phase 2) */}
          <fieldset className="space-y-2">
            <legend className={labelClass}>โรงเรียนที่เข้าถึงคอร์สนี้ได้</legend>
            {accessFailed ? (
              <p className="text-xs text-rose-600">
                โหลดสิทธิ์โรงเรียนเดิมไม่สำเร็จ การบันทึกครั้งนี้จะไม่เปลี่ยนสิทธิ์โรงเรียน
              </p>
            ) : accessLoaded ? (
              <SchoolAccessPicker value={schoolAccess} onChange={setSchoolAccess} showError={triedSubmit} />
            ) : (
              <p className="text-xs text-[#6B7773]">กำลังโหลดสิทธิ์โรงเรียนที่บันทึกไว้...</p>
            )}
          </fieldset>

          <div className="space-y-2">
            <span className={labelClass}>รูปปกคอร์ส</span>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                aria-label="ลิงก์รูปปก"
                value={isUploadedFile || localPreview ? "" : thumbnailUrl}
                onChange={(e) => {
                  uploadSeq.current += 1;
                  setIsUploading(false);
                  setLocalPreview("");
                  setThumbnailUrl(e.target.value);
                  setPreviewError(false);
                }}
                placeholder={
                  isUploading
                    ? "กำลังอัปโหลดรูป..."
                    : isUploadedFile || localPreview
                    ? "ใช้รูปที่อัปโหลดจากเครื่อง"
                    : "วางลิงก์รูปภาพ (https://...) หรือเลือกรูปจากเครื่อง"
                }
                className={`flex-1 ${inputClass} text-xs sm:text-sm`}
              />
              <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/20 px-4 py-2.5 text-xs font-bold text-[#004643] hover:bg-[#ABD1C6]/40 cursor-pointer transition">
                <LuUpload className="h-4 w-4" aria-hidden="true" />
                <span>{previewSrc ? "เปลี่ยนรูป" : "เลือกรูปจากเครื่อง"}</span>
                <input type="file" accept={IMAGE_ACCEPT} onChange={handleImageFileChange} className="hidden" />
              </label>
            </div>
            <p className="text-[11px] text-[#6B7773]">PNG, JPG หรือ WEBP ขนาดไม่เกิน 5 MB</p>
            {fileError && <p className="text-xs font-semibold text-rose-600">{fileError}</p>}
            {previewSrc && !previewError && (
              <div className="relative mt-2 overflow-hidden rounded-2xl border border-[#E5E9E7] bg-gray-50 h-36">
                <img
                  src={previewSrc}
                  alt="ตัวอย่างรูปปก"
                  onError={() => setPreviewError(true)}
                  className="h-full w-full object-cover"
                />
                {isUploading && (
                  <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 text-xs font-bold text-white">
                    <LuLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
                    กำลังอัปโหลด...
                  </div>
                )}
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute top-2 right-2 rounded-xl bg-black/60 p-1.5 text-white hover:bg-black/80 transition cursor-pointer"
                  title="เอารูปปกออก"
                >
                  <LuX className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            {previewError && (
              <p className="text-xs text-rose-600">
                โหลดรูปจากลิงก์นี้ไม่ได้ กรุณาตรวจสอบลิงก์อีกครั้ง
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E9E7]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E9E7] bg-white px-5 py-2.5 text-xs font-bold text-[#26332F] hover:bg-gray-50 transition cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploading || !title.trim() || needsNewCategoryName || !accessLoaded}
              className="rounded-xl bg-[#ABD1C6] px-6 py-2.5 text-xs font-bold text-[#20302C] hover:bg-[#9bc3b7] disabled:opacity-50 transition cursor-pointer shadow-sm"
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CourseFormModal;
