import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LuDownload, LuSearch, LuUsers, LuTrendingUp, LuClipboardCheck } from "react-icons/lu";
import CourseManageTabs from "../../../features/courses/components/CourseManageTabs";
import classroomService from "../../../services/classroomService";
import { notify } from "../../../store/useToastStore";
import LearnerProgressModal from "./components/LearnerProgressModal";

// ======================================================
// CourseProgress — แท็บ "ความก้าวหน้า & คะแนน" ของคอร์ส (Phase 2 ข้อ 18–19, UAT-039–040)
// - ตารางผู้เรียนทุกคน: บทที่เรียนจบ, ความคืบหน้า, คะแนนดีที่สุดของแต่ละแบบทดสอบ/แบบฝึกหัด
// - กดชื่อผู้เรียนเพื่อดูสถานะรายบทและประวัติการทำทุกครั้ง
// - ส่งออก CSV (เปิดด้วย Excel ได้)
// ใช้ได้เฉพาะผู้สอนเจ้าของคอร์สและผู้ดูแลระบบ (Backend ตรวจสิทธิ์ซ้ำ)
// ======================================================

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("th-TH", { dateStyle: "medium" }) : "-");

function ScoreCell({ cell, passing }) {
  if (!cell) return <span className="text-[#6B7773]">-</span>;
  if (cell.best_percentage == null) return <span className="text-[#6B7773]">{cell.attempts} ครั้ง</span>;
  const pass = cell.is_passed ?? (passing != null ? cell.best_percentage >= passing : null);
  const tone = pass === false ? "text-rose-700" : pass === true ? "text-emerald-700" : "text-[#26332F]";
  return (
    <span className={`font-mono font-bold ${tone}`} title={`ทำ ${cell.attempts} ครั้ง`}>
      {cell.best_percentage}%
    </span>
  );
}

function CourseProgress() {
  const { classroomId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await classroomService.getGradebook(classroomId));
    } catch (err) {
      setError(err.response?.data?.message || "โหลดความก้าวหน้าของผู้เรียนไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setLoading(false);
    }
  }, [classroomId]);

  useEffect(() => {
    load();
  }, [load]);

  const learners = useMemo(() => {
    const rows = data?.learners || [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => `${r.name} ${r.email}`.toLowerCase().includes(q));
  }, [data, search]);

  const summary = useMemo(() => {
    const rows = data?.learners || [];
    if (!rows.length) return { count: 0, avg: 0, done: 0, enrolled: 0 };
    const avg = rows.reduce((s, r) => s + (r.progress_percent || 0), 0) / rows.length;
    return {
      count: rows.length,
      avg: Math.round(avg * 10) / 10,
      done: rows.filter((r) => r.progress_percent >= 100).length,
      // "สมาชิก" ในหน้าคอร์สนับเฉพาะคนที่ลงทะเบียนแล้ว ส่วนหน้านี้รวมผู้มีสิทธิ์จากโรงเรียน/เพิ่มรายคนด้วย
      enrolled: rows.filter((r) => r.is_enrolled).length,
    };
  }, [data]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await classroomService.downloadGradebookCsv(classroomId);
      notify.success("ดาวน์โหลดตารางคะแนนแล้ว");
    } catch (err) {
      notify.error(err.response?.data?.message || "ส่งออกตารางคะแนนไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setExporting(false);
    }
  };

  const quizzes = data?.quizzes || [];
  const exercises = data?.exercises || [];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
      <nav aria-label="breadcrumb" className="text-xs text-[#6B7773]">
        <Link to="/classrooms" className="hover:text-[#004643]">จัดการคอร์สเรียน</Link>
        <span className="mx-1.5">›</span>
        <Link to={`/classrooms/${classroomId}`} className="hover:text-[#004643]">{data?.course?.title || "..."}</Link>
        <span className="mx-1.5">›</span>
        <span className="font-bold text-[#004643]">ความก้าวหน้า & คะแนน</span>
      </nav>

      <h1 className="text-2xl font-black text-[#26332F]">{data?.course?.title || "กำลังโหลดคอร์ส..."}</h1>

      <CourseManageTabs classroomId={classroomId} active="progress" />

      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700">{error}</div>}

      {!error && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SummaryCard
              Icon={LuUsers}
              label="ผู้เรียนที่มีสิทธิ์เรียน"
              value={`${summary.count} คน`}
              note={`ลงทะเบียนแล้ว ${summary.enrolled} คน · มีสิทธิ์จากโรงเรียน/เพิ่มรายคน ${summary.count - summary.enrolled} คน`}
            />
            <SummaryCard Icon={LuTrendingUp} label="ความคืบหน้าเฉลี่ย" value={`${summary.avg}%`} />
            <SummaryCard Icon={LuClipboardCheck} label="เรียนจบทุกบท" value={`${summary.done} คน`} />
          </div>

          <section className="space-y-3 rounded-3xl border border-[#E5E9E7] bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="relative w-full sm:max-w-xs">
                <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7773]" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่อหรืออีเมลผู้เรียน"
                  className="w-full rounded-xl border border-[#E5E9E7] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#ABD1C6]"
                />
              </label>
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting || loading || !data?.learners?.length}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#003835] disabled:opacity-50 cursor-pointer"
              >
                <LuDownload className="h-4 w-4" aria-hidden="true" />
                {exporting ? "กำลังส่งออก..." : "ส่งออก CSV"}
              </button>
            </div>

            {loading ? (
              <p className="py-8 text-center text-sm text-[#6B7773]">กำลังโหลด...</p>
            ) : learners.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7773]">
                {search ? "ไม่พบผู้เรียนที่ตรงกับคำค้น" : "ยังไม่มีผู้เรียนในคอร์สนี้"}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E9E7] text-left text-xs text-[#6B7773]">
                      <th className="sticky left-0 bg-white py-2 pr-4 font-semibold">ผู้เรียน</th>
                      <th className="px-3 py-2 font-semibold whitespace-nowrap">ความคืบหน้า</th>
                      <th className="px-3 py-2 font-semibold whitespace-nowrap">ทำล่าสุด</th>
                      {quizzes.map((q) => (
                        <th key={q.quiz_id} className="px-3 py-2 font-semibold whitespace-nowrap" title={`เกณฑ์ผ่าน ${q.passing_score}%`}>
                          <span className="block text-[10px] text-[#004643]">แบบทดสอบ</span>
                          {q.title}
                        </th>
                      ))}
                      {exercises.map((e) => (
                        <th key={e.exercise_id} className="px-3 py-2 font-semibold whitespace-nowrap">
                          <span className="block text-[10px] text-amber-800">แบบฝึกหัด</span>
                          {e.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {learners.map((r) => (
                      <tr key={r.user_id} className="border-b border-[#E5E9E7]/70 hover:bg-[#FAFAFA]">
                        <td className="sticky left-0 bg-white py-2 pr-4">
                          <button
                            type="button"
                            onClick={() => setSelected(r)}
                            className="text-left font-semibold text-[#004643] hover:underline cursor-pointer"
                          >
                            {r.name}
                          </button>
                          <p className="text-[11px] text-[#6B7773]">{r.email}</p>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-[#E5E9E7]">
                              <div className="h-full bg-[#004643]" style={{ width: `${r.progress_percent}%` }} />
                            </div>
                            <span className="whitespace-nowrap text-xs font-mono">
                              {r.lessons_completed}/{data.lessons_total}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs text-[#6B7773]">{fmtDate(r.last_activity_at)}</td>
                        {quizzes.map((q) => (
                          <td key={q.quiz_id} className="px-3 py-2 text-center">
                            <ScoreCell cell={r.quizzes[q.quiz_id]} passing={q.passing_score} />
                          </td>
                        ))}
                        {exercises.map((e) => (
                          <td key={e.exercise_id} className="px-3 py-2 text-center">
                            <ScoreCell cell={r.exercises[e.exercise_id]} passing={50} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-[11px] text-[#6B7773]">
                  คะแนนในตารางคือคะแนนครั้งที่ดีที่สุด สีเขียวคือผ่านเกณฑ์ สีแดงคือยังไม่ผ่าน "-" คือยังไม่ได้ทำ
                </p>
              </div>
            )}
          </section>
        </>
      )}

      <LearnerProgressModal classroomId={classroomId} learner={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function SummaryCard({ Icon, label, value, note }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[#E5E9E7] bg-white p-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-xs text-[#6B7773]">{label}</p>
        <p className="text-lg font-black text-[#26332F]">{value}</p>
        {note && <p className="text-[11px] text-[#6B7773]">{note}</p>}
      </div>
    </div>
  );
}

export default CourseProgress;
