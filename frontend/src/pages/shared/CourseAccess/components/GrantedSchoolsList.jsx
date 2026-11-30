import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { GradePills, gradeSummary } from "../../../../features/courses/components/SchoolAccessPicker";
import { schoolInitial } from "../../../admin/Schools/components/SchoolTableRow";

// ======================================================
// GrantedSchoolsList — แท็บ "สิทธิ์โรงเรียน" แบบรายการ (Mockup หน้า 4)
// ใช้เมื่อคอร์สตั้งเป็น "เลือกเฉพาะโรงเรียน" แต่ละแถว: แก้ไขชั้นปี / ยกเลิกสิทธิ์
// ด้านล่างมี dropdown เพิ่มโรงเรียนที่ยังไม่มีสิทธิ์
// แก้ที่นี่แค่เปลี่ยน draft ของหน้า CourseAccess ยังไม่บันทึกจนกด "บันทึกสิทธิ์"
// ======================================================

function GrantedSchoolsList({ value, onChange, options }) {
  const [editing, setEditing] = useState(null);
  const [toAdd, setToAdd] = useState("");

  const byId = Object.fromEntries(options.schools.map((s) => [s.school_id, s]));
  const selectedIds = new Set(value.schools.map((s) => s.school_id));
  const available = options.schools.filter((s) => !selectedIds.has(s.school_id));

  const setSchools = (schools) => onChange({ ...value, schools });
  const setGrades = (id, grades) =>
    setSchools(value.schools.map((s) => (s.school_id === id ? { ...s, grades } : s)));
  const revoke = (id) => {
    if (editing === id) setEditing(null);
    setSchools(value.schools.filter((s) => s.school_id !== id));
  };
  const add = () => {
    if (!toAdd) return;
    setSchools([...value.schools, { school_id: toAdd, grades: null }]);
    setToAdd("");
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-[#E5E9E7]">
        {value.schools.map((sel) => {
          const s = byId[sel.school_id];
          const name = s?.name || "โรงเรียน";
          const open = editing === sel.school_id;
          return (
            <div key={sel.school_id} className="border-b border-[#E5E9E7] last:border-b-0">
              <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ABD1C6]/30 font-black text-[#004643]">
                  {schoolInitial(name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-[#26332F]">{name}</p>
                  <p className="text-xs text-[#6B7773]">
                    {s?.code ? `${s.code} · ` : ""}ระดับชั้น:{" "}
                    <span className="font-bold text-sky-900">{gradeSummary(sel.grades, options.grades)}</span>
                    {s?.status === "inactive" && <span className="ml-1.5 text-amber-700">· โรงเรียนปิดใช้งานอยู่</span>}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#004643]">อนุญาต</span>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setEditing(open ? null : sel.school_id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    open ? "border-[#004643] bg-[#ABD1C6]/20 text-[#004643]" : "border-[#E5E9E7] bg-white text-[#26332F] hover:bg-gray-50"
                  }`}
                >
                  {open ? "เสร็จ" : "แก้ไขชั้นปี"}
                </button>
                <button
                  type="button"
                  onClick={() => revoke(sel.school_id)}
                  className="rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  ยกเลิกสิทธิ์
                </button>
              </div>
              {open && (
                <div className="space-y-2 bg-[#FAFAFA] px-4 py-3 sm:pl-[68px]">
                  <GradePills
                    grades={sel.grades}
                    options={options.grades}
                    onChange={(g) => setGrades(sel.school_id, g)}
                    label={`ระดับชั้นของ ${name}`}
                  />
                  {value.schools.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSchools(value.schools.map((x) => ({ ...x, grades: sel.grades })))}
                      className="text-[11px] font-bold text-[#004643] underline cursor-pointer"
                    >
                      ใช้ชั้นปีนี้กับทุกโรงเรียนที่ได้รับสิทธิ์
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {!value.schools.length && (
          <p className="p-6 text-center text-sm text-rose-600">
            ยังไม่มีโรงเรียนที่ได้รับสิทธิ์ เพิ่มอย่างน้อย 1 โรงเรียนก่อนบันทึก
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="add-school" className="block text-sm font-bold text-[#26332F]">เพิ่มโรงเรียน</label>
        <div className="flex flex-wrap gap-2">
          <select
            id="add-school"
            value={toAdd}
            onChange={(e) => setToAdd(e.target.value)}
            disabled={!available.length}
            className="min-w-[240px] flex-1 rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-sm text-[#26332F] cursor-pointer disabled:opacity-60 sm:max-w-md"
          >
            <option value="">{available.length ? "เลือกโรงเรียนที่ยังไม่มีสิทธิ์" : "ทุกโรงเรียนได้รับสิทธิ์แล้ว"}</option>
            {available.map((s) => (
              <option key={s.school_id} value={s.school_id}>
                {s.name}
                {s.code ? ` (${s.code})` : ""}
                {s.status === "inactive" ? " · ปิดใช้งาน" : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={add}
            disabled={!toAdd}
            className="inline-flex items-center gap-1 rounded-xl border border-[#004643] bg-white px-4 py-2.5 text-sm font-bold text-[#004643] hover:bg-[#ABD1C6]/20 disabled:opacity-50 cursor-pointer"
          >
            <LuPlus className="h-4 w-4" aria-hidden="true" />
            เพิ่ม
          </button>
        </div>
      </div>
    </div>
  );
}

export default GrantedSchoolsList;
