import { useCallback, useEffect, useMemo, useState } from "react";
import { LuUserPlus, LuSearch, LuInfo } from "react-icons/lu";
import classroomService from "../../../../services/classroomService";
import { notify } from "../../../../store/useToastStore";

// ======================================================
// LearnersPanel — แท็บ "ผู้เรียน (รายบุคคล)" (Mockup หน้า 5)
// ที่มาของสิทธิ์:
//   rule     = ได้จากโรงเรียน/ระดับชั้น      → ปุ่ม "ยกเว้น"
//   member   = ลงทะเบียน/ถูกเพิ่มเข้าคอร์สไว้แล้ว → ปุ่ม "ยกเว้น"
//   manual   = เพิ่มรายคน                    → ปุ่ม "นำออก"
//   excluded = ถูกยกเว้น เข้าไม่ได้           → ปุ่ม "คืนสิทธิ์"
// ======================================================

const SOURCE = {
  rule: { label: "ตามสิทธิ์โรงเรียน/ชั้นปี", cls: "bg-emerald-50 text-emerald-800" },
  member: { label: "ลงทะเบียนแล้ว", cls: "bg-gray-100 text-[#374151]" },
  manual: { label: "เพิ่มรายคน", cls: "bg-sky-50 text-sky-900" },
  excluded: { label: "ถูกยกเว้น", cls: "bg-rose-50 text-rose-800" },
};

const selectCls = "rounded-xl border border-[#E5E9E7] bg-white px-3 py-2 text-sm cursor-pointer";

function StatBox({ label, value, tone = "text-[#26332F]" }) {
  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-white p-3.5">
      <div className="text-xs text-[#6B7773]">{label}</div>
      <div className={`text-2xl font-black ${tone}`}>{value}</div>
    </div>
  );
}

function AddPanel({ classroomId, onAdded }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [roles, setRoles] = useState({});
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await classroomService.searchLearnerCandidates(classroomId, q);
        setResults(res.users || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search, classroomId]);

  const add = async (u) => {
    setBusyId(u.user_id);
    try {
      await classroomService.setLearnerOverride(classroomId, {
        user_id: u.user_id,
        type: "include",
        course_role: roles[u.user_id] || "student",
      });
      notify.success(`เพิ่ม ${u.name} เข้าคอร์สแล้ว`);
      setResults((r) => r.filter((x) => x.user_id !== u.user_id));
      onAdded();
    } catch (err) {
      notify.error(err.response?.data?.message || "เพิ่มผู้ใช้ไม่สำเร็จ");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-3 border-b border-[#E5E9E7] bg-[#ABD1C6]/10 p-4">
      <div>
        <p className="text-sm font-bold text-[#26332F]">เพิ่มผู้ใช้เข้าคอร์สนี้โดยตรง</p>
        <p className="text-xs text-[#6B7773]">
          ใช้กับกรณีพิเศษ เช่น นักเรียนต่างชั้นที่ครูอนุญาต หรือครูผู้สอนร่วม ผู้ที่เพิ่มรายคนเข้าเรียนได้แม้โรงเรียนหรือชั้นปีไม่อยู่ในสิทธิ์
        </p>
      </div>
      <label className="relative block max-w-md">
        <LuSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7773]" aria-hidden="true" />
        <input
          type="search"
          aria-label="ค้นหาผู้ใช้ด้วยชื่อหรืออีเมล"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="พิมพ์ชื่อหรืออีเมลอย่างน้อย 2 ตัวอักษร"
          className="w-full rounded-xl border border-[#E5E9E7] bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#ABD1C6] focus:outline-none"
        />
      </label>
      {searching && <p className="text-xs text-[#6B7773]">กำลังค้นหา...</p>}
      {!searching && search.trim().length >= 2 && !results.length && (
        <p className="text-xs text-[#6B7773]">ไม่พบผู้ใช้ หรือผู้ใช้นี้มีสิทธิ์รายบุคคลในคอร์สอยู่แล้ว</p>
      )}
      {results.length > 0 && (
        <ul className="divide-y divide-[#F0F2F1] overflow-hidden rounded-2xl border border-[#E5E9E7] bg-white">
          {results.map((u) => (
            <li key={u.user_id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#26332F]">{u.name}</p>
                <p className="truncate text-xs text-[#6B7773]">
                  {u.email}
                  {u.schools.length > 0 && ` · ${u.schools.map((s) => s.name).join(", ")}`}
                  {u.grades.length > 0 && ` · ${u.grades.join(", ")}`}
                </p>
              </div>
              <select
                aria-label={`บทบาทในคอร์สของ ${u.name}`}
                value={roles[u.user_id] || "student"}
                onChange={(e) => setRoles((r) => ({ ...r, [u.user_id]: e.target.value }))}
                className={selectCls}
              >
                <option value="student">นักเรียน</option>
                {u.is_instructor && <option value="instructor">ผู้สอน</option>}
              </select>
              <button
                type="button"
                onClick={() => add(u)}
                disabled={busyId === u.user_id}
                className="rounded-xl border border-[#004643] bg-white px-3.5 py-2 text-xs font-bold text-[#004643] hover:bg-[#004643]/10 disabled:opacity-50 cursor-pointer"
              >
                เพิ่มเข้าคอร์ส
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LearnersPanel({ classroomId }) {
  const [data, setData] = useState({ learners: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [school, setSchool] = useState("all");
  const [role, setRole] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await classroomService.getLearners(classroomId));
    } catch (err) {
      setError(err.response?.data?.message || "โหลดรายชื่อผู้เรียนไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [classroomId]);

  useEffect(() => {
    load();
  }, [load]);

  const schools = useMemo(() => {
    const map = new Map();
    data.learners.forEach((l) => l.schools.forEach((s) => map.set(s.school_id, s.name)));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], "th"));
  }, [data.learners]);

  const rows = data.learners.filter((l) => {
    const text = `${l.name} ${l.email}`.toLowerCase();
    return (
      (!q.trim() || text.includes(q.trim().toLowerCase())) &&
      (school === "all" || l.schools.some((s) => s.school_id === school)) &&
      (role === "all" || l.course_role === role)
    );
  });

  const act = async (l) => {
    setBusyId(l.user_id);
    try {
      if (l.source === "rule" || l.source === "member") {
        await classroomService.setLearnerOverride(classroomId, { user_id: l.user_id, type: "exclude" });
        notify.success(`ยกเว้น ${l.name} แล้ว`);
      } else {
        await classroomService.removeLearnerOverride(classroomId, l.user_id);
        notify.success(l.source === "excluded" ? `คืนสิทธิ์ให้ ${l.name} แล้ว` : `นำ ${l.name} ออกแล้ว`);
      }
      await load();
    } catch (err) {
      notify.error(err.response?.data?.message || "บันทึกไม่สำเร็จ");
    } finally {
      setBusyId("");
    }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatBox label="มีสิทธิ์เข้าเรียน" value={s.active ?? 0} />
        <StatBox label="ได้สิทธิ์จากโรงเรียน/ชั้นปี" value={s.rule ?? 0} tone="text-emerald-800" />
        <StatBox label="เพิ่มรายคน" value={s.manual ?? 0} tone="text-sky-900" />
        <StatBox label="ถูกยกเว้น" value={s.excluded ?? 0} tone="text-rose-700" />
      </div>

      <section className="overflow-hidden rounded-3xl border border-[#E5E9E7] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E7] p-4">
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              aria-label="ค้นหาผู้เรียน"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหาชื่อหรืออีเมล"
              className="w-48 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2 text-sm focus:border-[#ABD1C6] focus:outline-none"
            />
            <select aria-label="กรองโรงเรียน" value={school} onChange={(e) => setSchool(e.target.value)} className={selectCls}>
              <option value="all">ทุกโรงเรียน</option>
              {schools.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label="กรองบทบาท" value={role} onChange={(e) => setRole(e.target.value)} className={selectCls}>
              <option value="all">ทุกบทบาท</option>
              <option value="student">นักเรียน</option>
              <option value="instructor">ผู้สอน</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen((v) => !v)}
            aria-expanded={addOpen}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#00332f] cursor-pointer"
          >
            <LuUserPlus className="h-4 w-4" aria-hidden="true" />
            เพิ่มผู้เรียนรายคน
          </button>
        </div>

        {addOpen && <AddPanel classroomId={classroomId} onAdded={load} />}

        {error && <p className="p-4 text-sm font-bold text-rose-700">{error}</p>}
        {loading ? (
          <p className="p-6 text-center text-sm text-[#6B7773]">กำลังโหลด...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-[#FAFAFA] text-left text-xs text-[#6B7773]">
                <tr>
                  <th className="px-4 py-2.5 font-bold">ชื่อ</th>
                  <th className="px-3 py-2.5 font-bold">โรงเรียน</th>
                  <th className="px-3 py-2.5 font-bold">ชั้นปี</th>
                  <th className="px-3 py-2.5 font-bold">ที่มาของสิทธิ์</th>
                  <th className="px-3 py-2.5 font-bold">บทบาท</th>
                  <th className="px-4 py-2.5 text-right font-bold">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => {
                  const src = SOURCE[l.source] || SOURCE.member;
                  const excluded = l.source === "excluded";
                  const actLabel = excluded ? "คืนสิทธิ์" : l.source === "manual" ? "นำออก" : "ยกเว้น";
                  return (
                    <tr key={l.user_id} className={`border-t border-[#F0F2F1] ${excluded ? "bg-rose-50/40" : ""}`}>
                      <td className="px-4 py-2.5">
                        <p className={`font-semibold ${excluded ? "text-[#6B7773] line-through" : "text-[#26332F]"}`}>{l.name}</p>
                        <p className="text-xs text-[#6B7773]">{l.email}</p>
                      </td>
                      <td className="px-3 py-2.5 text-[#374151]">{l.schools.map((x) => x.name).join(", ") || "—"}</td>
                      <td className="px-3 py-2.5 text-[#374151]">{l.grades.join(", ") || "—"}</td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${src.cls}`}>{src.label}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            l.course_role === "instructor" ? "bg-[#004643] text-white" : "bg-gray-100 text-[#26332F]"
                          }`}
                        >
                          {l.course_role === "instructor" ? "ผู้สอน" : "นักเรียน"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => act(l)}
                          disabled={busyId === l.user_id}
                          aria-label={`${actLabel} ${l.name}`}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50 cursor-pointer ${
                            excluded
                              ? "border-[#E5E9E7] bg-white text-[#26332F] hover:bg-gray-50"
                              : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                          }`}
                        >
                          {actLabel}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && (
              <p className="p-6 text-center text-sm text-[#6B7773]">
                {data.learners.length ? "ไม่พบผู้ใช้ตามตัวกรองที่เลือก" : "ยังไม่มีผู้เรียนที่มีสิทธิ์เข้าคอร์สนี้"}
              </p>
            )}
            {data.truncated && (
              <p className="border-t border-[#F0F2F1] p-3 text-center text-xs text-[#6B7773]">
                แสดง 500 รายชื่อแรก ใช้ช่องค้นหาเพื่อหาคนที่ต้องการ
              </p>
            )}
          </div>
        )}
      </section>

      <div className="space-y-1 rounded-2xl border border-[#E5E9E7] bg-white p-4 text-xs text-[#374151]">
        <p className="flex items-center gap-1.5 text-sm font-bold text-[#26332F]">
          <LuInfo className="h-4 w-4" aria-hidden="true" />
          ลำดับการตรวจสิทธิ์เข้าคอร์ส
        </p>
        <p>1. ถ้าผู้ใช้ถูก <b>ยกเว้น</b> ในคอร์สนี้ จะเข้าไม่ได้ แม้โรงเรียนและชั้นปีจะมีสิทธิ์ หรือลงทะเบียนไว้แล้ว</p>
        <p>2. ถ้าผู้ใช้ถูก <b>เพิ่มรายคน</b> หรือลงทะเบียนอยู่แล้ว จะเข้าได้ แม้โรงเรียนหรือชั้นปีไม่อยู่ในสิทธิ์</p>
        <p>3. นอกนั้นใช้สิทธิ์ตาม <b>โรงเรียน + ระดับชั้น</b> ที่กำหนดในแท็บสิทธิ์โรงเรียน</p>
      </div>
    </div>
  );
}

export default LearnersPanel;
