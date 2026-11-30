import { useState } from "react";
import { LuX, LuUpload, LuDownload, LuFileSpreadsheet } from "react-icons/lu";
import adminService from "../../../../services/adminService";
import { notify } from "../../../../store/useToastStore";

// ======================================================
// ImportMembersModal — นำเข้าสมาชิกโรงเรียนจากไฟล์ CSV
// จับคู่กับบัญชีที่มีอยู่แล้วด้วยอีเมล (ไม่สร้างบัญชีใหม่ นักเรียนต้องสมัครก่อน)
// คอลัมน์: email, role, classroom  (classroom หลายห้องคั่นด้วย ;)
// ขั้นตอน: เลือกไฟล์ → ระบบตรวจ (dry_run) แสดงผลรายแถว → กดยืนยันจึงบันทึกเฉพาะแถวที่ผ่าน
// รองรับไฟล์จาก Excel ทั้ง "CSV UTF-8" และ CSV ภาษาไทยแบบเก่า (Windows-874)
// ======================================================

const MAX_ROWS = 1000;
const TEMPLATE = "email,role,classroom\nstudent01@school.ac.th,student,ม.4/1\nteacher01@school.ac.th,teacher,\n";

const STATUS = {
  add: { label: "เพิ่มใหม่", cls: "bg-emerald-50 text-[#004643]" },
  update: { label: "อัปเดต", cls: "bg-sky-50 text-sky-900" },
  unchanged: { label: "ไม่เปลี่ยน", cls: "bg-gray-100 text-[#4B5563]" },
  error: { label: "มีปัญหา", cls: "bg-rose-50 text-rose-700" },
};

// แยกบรรทัด CSV รองรับ "ค่าในเครื่องหมายคำพูด", "" และ , ในค่า
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === "\t") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const HEADER_ALIASES = {
  email: ["email", "e-mail", "อีเมล"],
  role: ["role", "บทบาท"],
  classroom: ["classroom", "class", "ห้อง", "ห้องเรียน"],
};

function toRows(table) {
  if (!table.length) return { rows: [], error: "ไฟล์ว่าง" };
  const header = table[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(
    Object.entries(HEADER_ALIASES).map(([key, names]) => [key, header.findIndex((h) => names.includes(h))])
  );
  if (idx.email < 0) return { rows: [], error: "ไม่พบคอลัมน์ email ในบรรทัดแรก (ใช้ไฟล์ตัวอย่างเป็นแบบได้)" };
  const rows = table.slice(1).map((r) => ({
    email: (r[idx.email] || "").trim(),
    role: idx.role >= 0 ? (r[idx.role] || "").trim() : "",
    classroom: idx.classroom >= 0 ? (r[idx.classroom] || "").trim() : "",
  }));
  if (!rows.length) return { rows, error: "ไฟล์มีแต่หัวตาราง ไม่มีรายชื่อ" };
  if (rows.length > MAX_ROWS) return { rows: [], error: `นำเข้าได้ครั้งละไม่เกิน ${MAX_ROWS} แถว` };
  return { rows, error: "" };
}

async function readText(file) {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buf);
  // ไฟล์ CSV ภาษาไทยจาก Excel รุ่นเก่าเป็น Windows-874 อ่านแบบ UTF-8 จะได้ตัว �
  const text = utf8.includes("�") ? new TextDecoder("windows-874").decode(buf) : utf8;
  return text.replace(/^﻿/, "");
}

function ImportMembersModal({ isOpen, onClose, school, onImported }) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [onlyProblems, setOnlyProblems] = useState(false);

  if (!isOpen) return null;

  const reset = () => {
    setFileName("");
    setRows([]);
    setResult(null);
    setError("");
    setOnlyProblems(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const check = async (data) => {
    const res = await adminService.importSchoolMembers(school.school_id, { rows: data, dry_run: true });
    setResult(res);
    setOnlyProblems(res.summary.error > 0);
  };

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    reset();
    setFileName(file.name);
    if (!/\.(csv|txt)$/i.test(file.name)) {
      setError("รองรับเฉพาะไฟล์ .csv (ใน Excel เลือก บันทึกเป็น → CSV UTF-8)");
      return;
    }
    setBusy(true);
    try {
      const parsed = toRows(parseCsv(await readText(file)));
      if (parsed.error) {
        setError(parsed.error);
        return;
      }
      setRows(parsed.rows);
      await check(parsed.rows);
    } catch (err) {
      setError(err.response?.data?.message || "อ่านหรือตรวจไฟล์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    setBusy(true);
    try {
      const res = await adminService.importSchoolMembers(school.school_id, { rows, dry_run: false });
      notify.success(res.message || "นำเข้าสมาชิกแล้ว");
      onImported?.();
      close();
    } catch (err) {
      setError(err.response?.data?.message || "นำเข้าไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob(["﻿" + TEMPLATE], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "school-members-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const s = result?.summary;
  const toSave = s ? s.add + s.update : 0;
  const shown = (result?.rows || []).filter((r) => !onlyProblems || r.status === "error");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#26332F]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-members-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E5E9E7] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E9E7] px-6 py-4">
          <div>
            <h2 id="import-members-title" className="text-base font-black text-[#26332F]">นำเข้าสมาชิกจากไฟล์ CSV</h2>
            <p className="text-xs text-[#6B7773]">{school.name} · จับคู่กับบัญชีที่สมัครไว้แล้วด้วยอีเมล</p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="ปิด"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E9E7] text-[#6B7773] hover:bg-gray-100 cursor-pointer"
          >
            <LuX className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="rounded-2xl bg-[#FAFAFA] p-4 text-xs leading-relaxed text-[#6B7773]">
            <p className="font-bold text-[#26332F]">รูปแบบไฟล์</p>
            <p>
              บรรทัดแรกเป็นหัวตาราง <code className="rounded bg-white px-1">email, role, classroom</code> · role ว่าง =
              นักเรียน (ใส่ได้ student, teacher, admin, member หรือ นักเรียน, ครู) · classroom ใส่ชื่อห้องที่มีในแท็บห้องเรียน
              หลายห้องคั่นด้วย <code className="rounded bg-white px-1">;</code> และใส่ได้เฉพาะนักเรียน
            </p>
            <p>อีเมลต้องเป็นบัญชีที่สมัครไว้แล้ว · สมาชิกเดิมจะถูกเพิ่มห้องให้ ไม่ถอดห้องเดิม</p>
            <button
              type="button"
              onClick={downloadTemplate}
              className="mt-2 inline-flex items-center gap-1 font-bold text-[#004643] underline cursor-pointer"
            >
              <LuDownload className="h-3.5 w-3.5" aria-hidden="true" />
              ดาวน์โหลดไฟล์ตัวอย่าง
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#E5E9E7] p-6 text-center hover:border-[#ABD1C6]">
            <input type="file" accept=".csv,text/csv" onChange={pickFile} className="sr-only" disabled={busy} />
            {fileName ? (
              <LuFileSpreadsheet className="h-7 w-7 text-[#004643]" aria-hidden="true" />
            ) : (
              <LuUpload className="h-7 w-7 text-[#6B7773]" aria-hidden="true" />
            )}
            <span className="text-sm font-bold text-[#26332F]">{fileName || "เลือกไฟล์ CSV"}</span>
            <span className="text-xs text-[#6B7773]">
              {busy ? "กำลังตรวจไฟล์..." : fileName ? `${rows.length} แถว · คลิกเพื่อเลือกไฟล์ใหม่` : `ไม่เกิน ${MAX_ROWS} แถวต่อครั้ง`}
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">
              {error}
            </p>
          )}

          {result && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Object.entries(STATUS).map(([k, v]) => (
                  <div key={k} className={`rounded-xl px-3 py-2 ${v.cls}`}>
                    <p className="text-xs">{v.label}</p>
                    <p className="text-xl font-black">{s[k]}</p>
                  </div>
                ))}
              </div>
              {s.error > 0 && (
                <label className="flex items-center gap-2 text-xs text-[#26332F]">
                  <input
                    type="checkbox"
                    checked={onlyProblems}
                    onChange={(e) => setOnlyProblems(e.target.checked)}
                    className="accent-[#004643]"
                  />
                  แสดงเฉพาะแถวที่มีปัญหา (แถวที่มีปัญหาจะไม่ถูกบันทึก)
                </label>
              )}
              <div className="max-h-72 overflow-auto rounded-2xl border border-[#E5E9E7]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#FAFAFA] text-[#6B7773]">
                    <tr>
                      <th className="px-3 py-2 font-bold">แถว</th>
                      <th className="px-3 py-2 font-bold">อีเมล</th>
                      <th className="px-3 py-2 font-bold">ห้องเรียน</th>
                      <th className="px-3 py-2 font-bold">ผล</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E9E7]">
                    {shown.map((r) => (
                      <tr key={r.row}>
                        <td className="px-3 py-2 text-[#6B7773]">{r.row + 1}</td>
                        <td className="px-3 py-2 text-[#26332F]">{r.email || "—"}</td>
                        <td className="px-3 py-2 text-[#26332F]">{r.classrooms.join(", ") || "—"}</td>
                        <td className="px-3 py-2">
                          <span className={`mr-1.5 rounded-full px-2 py-0.5 font-bold ${STATUS[r.status].cls}`}>
                            {STATUS[r.status].label}
                          </span>
                          <span className="text-[#6B7773]">{r.message}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E5E9E7] px-6 py-4">
          <button
            type="button"
            onClick={close}
            className="rounded-xl border border-[#E5E9E7] bg-white px-5 py-2.5 text-sm font-bold text-[#26332F] hover:bg-gray-50 cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={busy || !toSave}
            className="rounded-xl bg-[#004643] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#00332f] disabled:opacity-50 cursor-pointer"
          >
            {busy ? "กำลังดำเนินการ..." : toSave ? `ยืนยันนำเข้า ${toSave} คน` : "ไม่มีรายการที่นำเข้าได้"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ImportMembersModal;
