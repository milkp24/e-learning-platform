import { useEffect, useMemo, useState } from "react";
import { LuGlobe, LuSchool, LuSearch, LuX, LuInfo } from "react-icons/lu";
import classroomService from "../../../../services/classroomService";

// ======================================================
// SchoolAccessPicker — กำหนดโรงเรียนและระดับชั้นที่เข้าคอร์สได้ (Phase 2)
// ใช้ทั้งในฟอร์มสร้าง/แก้ไขคอร์ส และแท็บ "สิทธิ์โรงเรียน" ของหน้าสิทธิ์คอร์ส
// value = { mode: "all" | "selected", all_grades: string[] | null,
//           schools: [{ school_id, grades: string[] | null }] }
//   grades = null หมายถึงทุกชั้นปี
// เลือกครบทุกชั้นในรายการ = กลับเป็นทุกชั้นปีอัตโนมัติ
// ======================================================

export const EMPTY_SCHOOL_ACCESS = { mode: "all", all_grades: null, schools: [] };

// แปลงค่าจาก API ให้อยู่ในรูปที่ Picker ใช้
export function normalizeSchoolAccess(raw) {
  if (!raw) return EMPTY_SCHOOL_ACCESS;
  return {
    mode: raw.mode === "selected" ? "selected" : "all",
    all_grades: raw.all_grades?.length ? raw.all_grades : null,
    schools: (raw.schools || []).map((s) => ({
      school_id: s.school_id,
      grades: s.grades?.length ? s.grades : null,
    })),
  };
}

// ข้อความเตือนถ้ายังบันทึกไม่ได้ (คืนค่าว่าง = ผ่าน)
export function schoolAccessError(value) {
  if (value?.mode === "selected" && !(value.schools || []).length) {
    return "กรุณาเลือกอย่างน้อย 1 โรงเรียน หรือเลือก “อนุญาตทุกโรงเรียน”";
  }
  return "";
}

export function gradeSummary(grades, allGrades = []) {
  if (!grades || !grades.length) return "ทุกชั้นปี";
  const idx = grades.map((g) => allGrades.indexOf(g)).filter((i) => i >= 0).sort((a, b) => a - b);
  if (idx.length === grades.length && idx.length > 1 && idx[idx.length - 1] - idx[0] === idx.length - 1) {
    return `${allGrades[idx[0]]}–${allGrades[idx[idx.length - 1]]}`;
  }
  return [...grades].sort((a, b) => allGrades.indexOf(a) - allGrades.indexOf(b)).join(", ");
}

export function summarizeSchoolAccess(value, gradeOptions = []) {
  if (!value || value.mode !== "selected") {
    return `อนุญาตทุกโรงเรียน · ${gradeSummary(value?.all_grades, gradeOptions)}`;
  }
  const limited = value.schools.filter((s) => s.grades?.length).length;
  return `เฉพาะ ${value.schools.length} โรงเรียนที่เลือก · ${limited ? `จำกัดชั้นปี ${limited} แห่ง` : "ทุกชั้นปี"}`;
}

const pillBase =
  "inline-flex h-8 items-center rounded-full px-3 text-xs font-bold transition cursor-pointer border";
const pillOn = "border-[#004643] bg-[#004643] text-white";
const pillOff = "border-[#E5E9E7] bg-white text-[#26332F] hover:border-[#ABD1C6]";

export function GradePills({ grades, options, onChange, label }) {
  const current = grades || [];
  const toggle = (g) => {
    const next = current.includes(g) ? current.filter((x) => x !== g) : [...current, g];
    onChange(next.length === 0 || next.length === options.length ? null : next);
  };
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={!current.length}
        onClick={() => onChange(null)}
        className={`${pillBase} ${!current.length ? pillOn : pillOff}`}
      >
        ทุกชั้นปี
      </button>
      {options.map((g) => (
        <button
          key={g}
          type="button"
          aria-pressed={current.includes(g)}
          onClick={() => toggle(g)}
          className={`${pillBase} ${current.includes(g) ? pillOn : pillOff}`}
        >
          {g}
        </button>
      ))}
    </div>
  );
}

function SchoolAccessPicker({ value = EMPTY_SCHOOL_ACCESS, onChange, showError = false, onOptionsLoaded }) {
  const [options, setOptions] = useState({ schools: [], grades: [] });
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    classroomService
      .getSchoolAccessOptions()
      .then((res) => {
        if (cancelled) return;
        const next = { schools: res.schools || [], grades: res.grades || [] };
        setOptions(next);
        onOptionsLoaded?.(next);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.response?.data?.message || "โหลดรายชื่อโรงเรียนไม่สำเร็จ");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const schoolById = useMemo(
    () => Object.fromEntries(options.schools.map((s) => [s.school_id, s])),
    [options.schools]
  );
  const selectedIds = new Set(value.schools.map((s) => s.school_id));
  const q = query.trim().toLowerCase();
  const found = options.schools.filter(
    (s) =>
      (!q || `${s.name} ${s.code || ""}`.toLowerCase().includes(q)) &&
      (statusFilter === "all" || (statusFilter === "active") === (s.status === "active"))
  );

  const set = (patch) => onChange({ ...value, ...patch });
  const setSchools = (schools) => set({ schools });
  const toggleSchool = (id) =>
    setSchools(
      selectedIds.has(id)
        ? value.schools.filter((s) => s.school_id !== id)
        : [...value.schools, { school_id: id, grades: null }]
    );
  const selectFound = () =>
    setSchools([
      ...value.schools,
      ...found.filter((s) => !selectedIds.has(s.school_id)).map((s) => ({ school_id: s.school_id, grades: null })),
    ]);
  const setGrades = (id, grades) =>
    setSchools(value.schools.map((s) => (s.school_id === id ? { ...s, grades } : s)));
  const applyToAll = (grades) => setSchools(value.schools.map((s) => ({ ...s, grades })));

  const error = showError ? schoolAccessError(value) : "";
  const modes = [
    { key: "all", label: "อนุญาตทุกโรงเรียน", hint: "ทุกโรงเรียนในระบบเข้าถึงได้", icon: LuGlobe },
    { key: "selected", label: "เลือกเฉพาะโรงเรียนที่ต้องการ", hint: "ค้นหาและเลือกได้หลายแห่ง", icon: LuSchool },
  ];

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="รูปแบบสิทธิ์โรงเรียน" className="grid gap-2 sm:grid-cols-2">
        {modes.map((m) => {
          const Icon = m.icon;
          const on = value.mode === m.key;
          return (
            <button
              key={m.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set({ mode: m.key })}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                on ? "border-[#004643] bg-[#ABD1C6]/20 ring-1 ring-[#004643]" : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6]"
              }`}
            >
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  on ? "bg-[#004643] text-white" : "bg-gray-100 text-[#6B7773]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="space-y-0.5">
                <span className="block text-sm font-bold text-[#26332F]">{m.label}</span>
                <span className="block text-xs text-[#6B7773]">{m.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {loadError && <p className="text-xs font-semibold text-rose-600">{loadError}</p>}

      {value.mode === "all" && (
        <div className="space-y-2 rounded-2xl bg-[#ABD1C6]/15 p-3.5">
          <p className="text-xs text-[#004643]">ทุกโรงเรียนในระบบเข้าถึงคอร์สนี้ได้ ไม่ต้องเลือกรายโรงเรียน</p>
          <p className="text-xs font-bold text-[#26332F]">
            ระดับชั้นที่เข้าถึงได้ <span className="font-normal text-[#6B7773]">· {gradeSummary(value.all_grades, options.grades)}</span>
          </p>
          <GradePills
            grades={value.all_grades}
            options={options.grades}
            onChange={(g) => set({ all_grades: g })}
            label="ระดับชั้นสำหรับทุกโรงเรียน"
          />
        </div>
      )}

      {value.mode === "selected" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <label className="relative flex-1 min-w-[200px]">
              <LuSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7773]" aria-hidden="true" />
              <input
                type="search"
                aria-label="ค้นหาโรงเรียน"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อหรือรหัสโรงเรียน"
                className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] py-2.5 pl-9 pr-3 text-sm focus:border-[#ABD1C6] focus:bg-white focus:outline-none"
              />
            </label>
            <select
              aria-label="กรองสถานะโรงเรียน"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E5E9E7] bg-white px-3 text-sm cursor-pointer"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="active">เปิดใช้งาน</option>
              <option value="inactive">ปิดใช้งาน</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#6B7773]">พบ {found.length} โรงเรียน</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={selectFound}
                disabled={!found.length}
                className="rounded-lg border border-[#ABD1C6] bg-white px-3 py-1.5 font-bold text-[#004643] hover:bg-[#ABD1C6]/20 disabled:opacity-50 cursor-pointer"
              >
                เลือกผลการค้นหาทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => setSchools([])}
                disabled={!value.schools.length}
                className="rounded-lg border border-[#E5E9E7] bg-white px-3 py-1.5 font-bold text-[#26332F] hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
              >
                ล้างที่เลือก
              </button>
            </div>
          </div>

          <div
            className={`max-h-64 overflow-y-auto rounded-2xl border ${
              error ? "border-rose-400 ring-1 ring-rose-400" : "border-[#E5E9E7]"
            }`}
          >
            {found.map((s) => {
              const checked = selectedIds.has(s.school_id);
              return (
                <label
                  key={s.school_id}
                  className={`flex cursor-pointer items-center gap-3 border-b border-[#F0F2F1] px-3.5 py-2.5 last:border-b-0 ${
                    checked ? "bg-[#ABD1C6]/15" : "bg-white hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSchool(s.school_id)}
                    className="h-4 w-4 accent-[#004643]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#26332F]">{s.name}</span>
                    {s.code && <span className="text-xs text-[#6B7773]">{s.code}</span>}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      s.status === "active" ? "bg-emerald-50 text-emerald-800" : "bg-gray-100 text-[#4B5563]"
                    }`}
                  >
                    {s.status === "active" ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                  </span>
                </label>
              );
            })}
            {!found.length && (
              <p className="p-5 text-center text-xs text-[#6B7773]">
                {options.schools.length ? "ไม่พบโรงเรียนที่ตรงกับคำค้น" : "ยังไม่มีโรงเรียนในระบบ"}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <span className="text-sm font-bold text-[#26332F]">
                เลือกแล้ว {value.schools.length} โรงเรียน · กำหนดระดับชั้น
              </span>
              <span className="text-[11px] text-[#6B7773]">ค่าเริ่มต้นคือทุกชั้นปี กดเลือกชั้นเพื่อจำกัดเฉพาะบางชั้น</span>
            </div>
            {value.schools.map((sel) => {
              const s = schoolById[sel.school_id];
              const name = s?.name || "โรงเรียน";
              return (
                <div key={sel.school_id} className="space-y-2 rounded-2xl border border-[#E5E9E7] bg-white p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 text-sm font-bold text-[#26332F]">
                      {name} {s?.code && <span className="font-normal text-xs text-[#6B7773]">{s.code}</span>}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        sel.grades?.length ? "bg-sky-50 text-sky-900" : "bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {gradeSummary(sel.grades, options.grades)}
                    </span>
                    {value.schools.length > 1 && (
                      <button
                        type="button"
                        onClick={() => applyToAll(sel.grades)}
                        className="text-[11px] font-bold text-[#004643] underline cursor-pointer"
                      >
                        ใช้ชั้นปีนี้กับทุกโรงเรียนที่เลือก
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleSchool(sel.school_id)}
                      aria-label={`นำ ${name} ออก`}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      <LuX className="h-3.5 w-3.5" aria-hidden="true" />
                      นำออก
                    </button>
                  </div>
                  <GradePills
                    grades={sel.grades}
                    options={options.grades}
                    onChange={(g) => setGrades(sel.school_id, g)}
                    label={`ระดับชั้นของ ${name}`}
                  />
                </div>
              );
            })}
            {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          </div>
        </div>
      )}

      <p className="flex items-start gap-1.5 text-[11px] text-[#6B7773]">
        <LuInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ต้องการเพิ่มหรือยกเว้นนักเรียนเป็นรายคน ทำได้ที่หน้า “สิทธิ์และผู้เรียน” ของคอร์สหลังบันทึก
      </p>
    </div>
  );
}

export default SchoolAccessPicker;
