import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { LuChevronDown } from "react-icons/lu";
import adminService from "../../../services/adminService";
import useAuthStore from "../../../store/useAuthStore";
import { notify } from "../../../store/useToastStore";
import { email, firstError, optionalText, phone, requiredText } from "../../../utils/formValidation";
import SchoolPeopleSection from "./components/SchoolPeopleSection";

// ======================================================
// SchoolForm — หน้าเพิ่ม / แก้ไขโรงเรียน (Mockup หน้า 2)
//   /admin/schools/new             → สร้าง (schools.create)
//   /admin/schools/:schoolId/edit  → แก้ไข (schools.edit)
// ฟิลด์หลัก: ชื่อ*, รหัส (ห้ามซ้ำ), อีเมลติดต่อ, สถานะ
// เบอร์โทร / ที่อยู่ อยู่ใน "ข้อมูลเพิ่มเติม" (ฟิลด์เดิมของระบบ ไม่บังคับ)
// แก้ไขจะส่งเฉพาะฟิลด์ที่เปลี่ยน (PATCH) Backend ตรวจรหัสซ้ำ/อีเมลซ้ำอีกชั้น
// หน้าแก้ไขมีส่วน "สมาชิกและห้องเรียน" ใต้ฟอร์ม (SchoolPeopleSection)
// สร้างโรงเรียนเสร็จจะพาไปหน้าแก้ไขของโรงเรียนนั้น เพื่อเพิ่มสมาชิก/ห้องเรียนต่อได้ทันที
// ======================================================

const EMPTY = { name: "", code: "", contact_email: "", contact_phone: "", address: "", status: "active" };

const STATUS_OPTIONS = [
  { value: "active", label: "เปิดใช้งาน", hint: "ผู้ใช้ของโรงเรียนเข้าระบบได้" },
  { value: "inactive", label: "ปิดใช้งาน", hint: "ระงับการเข้าใช้ชั่วคราว" },
];

const inputCls = (bad) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-sm text-[#26332F] placeholder-[#6B7773]/70 focus:outline-none transition ${
    bad ? "border-rose-400 ring-1 ring-rose-400" : "border-[#E5E9E7] focus:border-[#ABD1C6]"
  }`;

function toForm(school) {
  return {
    name: school.name || "",
    code: school.code || "",
    contact_email: school.contact_email || "",
    contact_phone: school.contact_phone || "",
    address: school.address || "",
    status: school.status === "inactive" ? "inactive" : "active",
  };
}

function SchoolForm() {
  const { schoolId } = useParams();
  const isEdit = Boolean(schoolId);
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = location.state?.from || "/admin/schools";
  const { hasPermission } = useAuthStore();
  const allowed = hasPermission(isEdit ? "schools.edit" : "schools.create");

  const [form, setForm] = useState(EMPTY);
  const [original, setOriginal] = useState(EMPTY);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [field, setField] = useState("");
  const [saving, setSaving] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [school, setSchool] = useState(null);

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    adminService
      .getSchoolById(schoolId)
      .then((res) => {
        if (cancelled) return;
        const data = res.school || res;
        setSchool(data);
        const value = toForm(data);
        setForm(value);
        setOriginal(value);
        setShowMore(Boolean(value.contact_phone || value.address));
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.response?.data?.message || "ไม่พบข้อมูลโรงเรียนนี้");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isEdit, schoolId]);

  const change = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (error) {
      setError("");
      setField("");
    }
  };

  const fail = (message, key = "") => {
    setError(message);
    setField(key);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = {
      name: form.name.trim(),
      code: form.code.trim(),
      contact_email: form.contact_email.trim().toLowerCase(),
      contact_phone: form.contact_phone.trim(),
      address: form.address.trim(),
      status: form.status,
    };

    // กติกาเดียวกับ Backend (ข้อ 37)
    const checks = [
      ["name", requiredText(clean.name, "ชื่อโรงเรียน", { min: 2, max: 255 })],
      ["code", optionalText(clean.code, "รหัสโรงเรียน", 50)],
      ["contact_email", email(clean.contact_email, { label: "อีเมลติดต่อ" })],
      ["contact_phone", phone(clean.contact_phone)],
      ["address", optionalText(clean.address, "ที่อยู่", 1000)],
    ];
    const bad = checks.find(([, msg]) => msg);
    if (bad) {
      if (bad[0] === "contact_phone" || bad[0] === "address") setShowMore(true);
      fail(firstError(bad[1]), bad[0]);
      return;
    }

    const payload = {};
    Object.entries(clean).forEach(([k, v]) => {
      if (!isEdit || v !== original[k].trim()) payload[k] = k === "status" ? v : v || null;
    });
    if (isEdit && !Object.keys(payload).length) {
      navigate(backTo);
      return;
    }

    setSaving(true);
    try {
      if (isEdit) {
        await adminService.updateSchool(schoolId, payload);
        notify.success("บันทึกข้อมูลโรงเรียนแล้ว");
        navigate(backTo);
      } else {
        const res = await adminService.createSchool(payload);
        const newId = res?.school?.school_id;
        notify.success(`เพิ่ม ${clean.name} แล้ว เพิ่มสมาชิกและห้องเรียนต่อได้เลย`);
        if (newId) navigate(`/admin/schools/${newId}/edit`, { replace: true, state: { from: backTo } });
        else navigate(backTo);
      }
    } catch (err) {
      const status = err.response?.status;
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (isEdit ? "บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" : "เพิ่มโรงเรียนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      fail(message, status === 409 ? (/อีเมล|email/i.test(message) ? "contact_email" : "code") : "");
    } finally {
      setSaving(false);
    }
  };

  const title = isEdit ? "แก้ไขโรงเรียน" : "เพิ่มโรงเรียน";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <nav aria-label="breadcrumb" className="text-xs text-[#6B7773]">
        <Link to={backTo} className="text-[#004643] hover:underline">จัดการโรงเรียน</Link>
        <span className="mx-1.5">›</span>
        <span className="font-bold text-[#004643]">{isEdit && original.name ? original.name : title}</span>
      </nav>

      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#26332F]">{title}</h1>
        <p className="text-sm text-[#6B7773]">
          {isEdit ? "แก้ไขข้อมูลโรงเรียนและสถานะการใช้งาน" : "กรอกข้อมูลที่จำเป็นเพื่อเพิ่มโรงเรียนเข้าสู่ระบบ"}
        </p>
      </div>

      {!allowed ? (
        <div className="rounded-[16px] border border-rose-200 bg-rose-50 p-5 text-sm font-bold text-rose-700">
          คุณไม่มีสิทธิ์{isEdit ? "แก้ไข" : "เพิ่ม"}โรงเรียน (ต้องการสิทธิ์: {isEdit ? "schools.edit" : "schools.create"})
        </div>
      ) : loadError ? (
        <div className="space-y-3 rounded-[16px] border border-rose-200 bg-rose-50 p-5">
          <p className="text-sm font-bold text-rose-700">{loadError}</p>
          <Link to={backTo} className="text-sm font-bold text-[#004643] underline">กลับไปหน้าจัดการโรงเรียน</Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 rounded-[16px] border border-[#E5E9E7] bg-white p-6 shadow-2xs sm:p-8"
        >
          {loading ? (
            <p className="py-10 text-center text-sm text-[#6B7773]">กำลังโหลดข้อมูลโรงเรียน...</p>
          ) : (
            <>
              <div className="space-y-2">
                <label htmlFor="school-name" className="block text-sm font-bold text-[#26332F]">
                  ชื่อโรงเรียน <span className="text-rose-600">*</span>
                </label>
                <input
                  id="school-name"
                  value={form.name}
                  onChange={change("name")}
                  placeholder="เช่น โรงเรียนตัวอย่าง A"
                  maxLength={255}
                  autoFocus={!isEdit}
                  aria-invalid={field === "name"}
                  className={inputCls(field === "name")}
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="school-code" className="block text-sm font-bold text-[#26332F]">รหัสโรงเรียน</label>
                  <input
                    id="school-code"
                    value={form.code}
                    onChange={change("code")}
                    placeholder="เช่น SCH-025"
                    maxLength={50}
                    aria-invalid={field === "code"}
                    aria-describedby="school-code-hint"
                    className={inputCls(field === "code")}
                  />
                  <p id="school-code-hint" className="text-xs text-[#6B7773]">ต้องไม่ซ้ำกับโรงเรียนอื่นในระบบ</p>
                </div>
                <div className="space-y-2">
                  <label htmlFor="school-email" className="block text-sm font-bold text-[#26332F]">อีเมลติดต่อ</label>
                  <input
                    id="school-email"
                    type="email"
                    value={form.contact_email}
                    onChange={change("contact_email")}
                    placeholder="contact@school.ac.th"
                    maxLength={255}
                    aria-invalid={field === "contact_email"}
                    className={inputCls(field === "contact_email")}
                  />
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-bold text-[#26332F]">สถานะโรงเรียน</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const on = form.status === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`cursor-pointer rounded-2xl border p-4 transition ${
                          on
                            ? "border-[#004643] bg-[#ABD1C6]/15 ring-1 ring-[#004643]"
                            : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="school-status"
                          value={opt.value}
                          checked={on}
                          onChange={change("status")}
                          className="sr-only"
                        />
                        <span className={`block text-base font-bold ${on ? "text-[#004643]" : "text-[#26332F]"}`}>
                          {opt.label}
                        </span>
                        <span className="mt-1 block text-xs text-[#6B7773]">{opt.hint}</span>
                      </label>
                    );
                  })}
                </div>
                {isEdit && original.status === "active" && form.status === "inactive" && (
                  <p className="text-xs font-semibold text-amber-700">
                    เมื่อปิดใช้งาน ผู้ใช้ของโรงเรียนนี้จะเข้าระบบไม่ได้จนกว่าจะเปิดใช้งานอีกครั้ง
                  </p>
                )}
              </fieldset>

              <div className="rounded-2xl border border-[#E5E9E7]">
                <button
                  type="button"
                  onClick={() => setShowMore((v) => !v)}
                  aria-expanded={showMore}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-bold text-[#26332F] cursor-pointer"
                >
                  <span>
                    ข้อมูลเพิ่มเติม <span className="font-normal text-[#6B7773]">(ไม่บังคับ · เบอร์โทร, ที่อยู่)</span>
                  </span>
                  <LuChevronDown className={`h-4 w-4 transition ${showMore ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {showMore && (
                  <div className="grid gap-5 border-t border-[#E5E9E7] p-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="school-phone" className="block text-sm font-bold text-[#26332F]">เบอร์โทรติดต่อ</label>
                      <input
                        id="school-phone"
                        type="tel"
                        value={form.contact_phone}
                        onChange={change("contact_phone")}
                        placeholder="เช่น 02-123-4567"
                        maxLength={50}
                        aria-invalid={field === "contact_phone"}
                        className={inputCls(field === "contact_phone")}
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <label htmlFor="school-address" className="block text-sm font-bold text-[#26332F]">ที่อยู่</label>
                      <textarea
                        id="school-address"
                        rows={3}
                        value={form.address}
                        onChange={change("address")}
                        maxLength={1000}
                        aria-invalid={field === "address"}
                        className={inputCls(field === "address")}
                      />
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-[#E5E9E7] pt-6">
                <button
                  type="button"
                  onClick={() => navigate(backTo)}
                  className="rounded-xl border border-[#E5E9E7] bg-white px-6 py-3 text-sm font-bold text-[#26332F] hover:bg-gray-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#004643] px-6 py-3 text-sm font-bold text-white hover:bg-[#00332f] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {isEdit && allowed && school && !loadError && (
        <SchoolPeopleSection school={school} canEdit={hasPermission("schools.edit")} />
      )}

      {!isEdit && allowed && (
        <p className="text-center text-xs text-[#6B7773]">
          เพิ่มสมาชิกและห้องเรียนได้หลังบันทึกโรงเรียน ระบบจะพาไปหน้าจัดการให้ทันที
        </p>
      )}
    </div>
  );
}

export default SchoolForm;
