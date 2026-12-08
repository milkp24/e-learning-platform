import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LuChartColumn, LuUsers, LuCircleCheck, LuCircleX, LuTarget, LuTimer, LuSearch, LuEye, LuRefreshCw, LuTriangleAlert,
} from "react-icons/lu";
import quizService from "../../../features/quizzes/services/quizService";
import LearnerResultModal from "./components/LearnerResultModal";
import QuestionStatsCard from "./components/QuestionStatsCard";
import { fmtDateTime, fmtDuration, fmtPercent, fmtScore } from "./components/format";

// ======================================================
// QuizResults — หน้า ผลการทดสอบ (ผู้สอน /instructor/quiz-results, ผู้ดูแล /admin/quiz-results)
// ข้อมูลทั้งหมดมาจาก GET /quizzes/:id/report (คำนวณจาก Submission จริงใน Backend — ไม่มีข้อมูลสมมติ)
// - ภาพรวม: จำนวนส่ง, ผู้ทำ (ไม่ซ้ำ), ผ่าน, ไม่ผ่าน, คะแนนเฉลี่ย, เวลาเฉลี่ย
// - แท็บ "รายบุคคล": ตารางผู้เรียน (คะแนนจากครั้งที่ดีที่สุด) ค้นหาชื่อ/อีเมล และเปิดรายละเอียดรายคน
// - แท็บ "รายข้อ": ผู้ตอบ ถูก/ผิด % ตอบถูก เฉลย และคำตอบของผู้เรียนแต่ละครั้ง
// ค่าที่ไม่มีข้อมูลแสดง "-" Backend ตรวจสิทธิ์ซ้ำ (ผู้สอนเจ้าของคอร์ส / Admin ที่มีสิทธิ์ quizzes.view / Super Admin)
// ======================================================

function QuizResults() {
  const [params, setParams] = useSearchParams();
  const quizId = params.get("quiz") || "";
  const [quizzes, setQuizzes] = useState([]);
  const [quizzesState, setQuizzesState] = useState("loading"); // loading | ready | error
  const [courseFilter, setCourseFilter] = useState("all");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState("learners");
  const [search, setSearch] = useState("");
  const [viewing, setViewing] = useState(null);

  const loadQuizzes = useCallback(() => {
    setQuizzesState("loading");
    quizService
      .getQuizzes()
      .then((d) => {
        setQuizzes(d.quizzes || []);
        setQuizzesState("ready");
      })
      .catch(() => setQuizzesState("error"));
  }, []);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  useEffect(() => {
    setReport(null);
    setSearch("");
    setViewing(null);
    if (!quizId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");
    quizService
      .getQuizReport(quizId)
      .then((d) => !cancelled && setReport(d))
      .catch((err) => !cancelled && setError(err.response?.data?.message || "โหลดผลการทดสอบไม่สำเร็จ กรุณาลองใหม่"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [quizId, reloadKey]);

  const courses = useMemo(
    () => [...new Map(quizzes.filter((q) => q.course_id).map((q) => [q.course_id, q.course_title])).entries()],
    [quizzes]
  );
  const quizOptions = quizzes.filter((q) => courseFilter === "all" || q.course_id === courseFilter);
  const allLearners = report?.learners || [];
  const keyword = search.trim().toLowerCase();
  const learners = keyword
    ? allLearners.filter((l) => `${l.name || ""} ${l.email || ""}`.toLowerCase().includes(keyword))
    : allLearners;
  const s = report?.summary;
  const noQuestions = report && report.quiz.questions_count === 0;
  const hasSubmissions = (s?.submissions || 0) > 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#26332F]">ผลการทดสอบ</h1>
        <p className="text-sm text-[#6B7773]">ดูคะแนน สถานะผ่าน/ไม่ผ่าน ประวัติการทำ และคำตอบของผู้เรียนแต่ละคน</p>
      </div>

      {/* เลือกแบบทดสอบ */}
      <div className="flex flex-col gap-3 rounded-[16px] border border-[#E5E9E7] bg-white p-4 shadow-2xs sm:flex-row">
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="กรองตามหลักสูตร"
          disabled={quizzesState !== "ready"}
          className="rounded-xl border border-[#E5E9E7] px-3 py-2.5 text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 sm:w-64">
          <option value="all">ทุกหลักสูตร</option>
          {courses.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
        <select value={quizId} onChange={(e) => setParams(e.target.value ? { quiz: e.target.value } : {})} aria-label="เลือกแบบทดสอบ"
          disabled={quizzesState !== "ready"}
          className="flex-1 rounded-xl border border-[#E5E9E7] px-3 py-2.5 text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-60">
          <option value="">{quizzesState === "loading" ? "กำลังโหลดรายการแบบทดสอบ..." : "-- เลือกแบบทดสอบ --"}</option>
          {quizOptions.map((q) => (
            <option key={q.quiz_id} value={q.quiz_id}>
              {q.title} ({q.course_title || "-"}{q.lesson_title ? ` · ${q.lesson_title}` : ""})
            </option>
          ))}
        </select>
      </div>

      {quizzesState === "error" && (
        <ErrorBox message="โหลดรายการแบบทดสอบไม่สำเร็จ" onRetry={loadQuizzes} />
      )}

      {!quizId && quizzesState === "ready" && (
        <div className="rounded-[16px] border border-dashed border-[#E5E9E7] bg-white p-12 text-center text-sm text-[#6B7773]">
          {quizzes.length === 0 ? "ยังไม่มีแบบทดสอบในระบบ" : "เลือกแบบทดสอบเพื่อดูผลการทดสอบ"}
        </div>
      )}

      {quizId && error && !loading && <ErrorBox message={error} onRetry={() => setReloadKey((k) => k + 1)} />}
      {loading && <LoadingSkeleton />}

      {report && !loading && (
        <>
          {/* ภาพรวม */}
          <section className="rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#26332F]">{report.quiz.title}</h2>
              <p className="text-xs text-[#6B7773]">
                {report.quiz.course_title || "-"}{report.quiz.lesson_title ? ` · ท้ายบท ${report.quiz.lesson_title}` : ""} ·{" "}
                {report.quiz.questions_count} ข้อ{s.total_points != null ? ` (${s.total_points} คะแนน)` : ""} · เกณฑ์ผ่าน {fmtPercent(s.passing_score)}
              </p>
            </div>
            {noQuestions && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <LuTriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" /> แบบทดสอบนี้ยังไม่มีข้อสอบ
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Stat Icon={LuChartColumn} label="ส่งแบบทดสอบ" value={`${s.submissions} ครั้ง`}
                sub={s.expired_attempts > 0 ? `หมดเวลาไม่ได้ส่ง ${s.expired_attempts} ครั้ง` : ""} />
              <Stat Icon={LuUsers} label="ผู้ทำแบบทดสอบ" value={`${s.learners} คน`} sub="นับไม่ซ้ำ" />
              <Stat Icon={LuCircleCheck} label="ผ่าน" value={`${s.passed} คน`} tone="text-emerald-700"
                sub={s.pass_rate != null ? `อัตราผ่าน ${fmtPercent(s.pass_rate)}` : ""} />
              <Stat Icon={LuCircleX} label="ไม่ผ่าน" value={`${s.failed} คน`} tone="text-rose-700" />
              <Stat Icon={LuTarget} label="คะแนนเฉลี่ย" value={fmtPercent(s.average_percentage)}
                sub={s.average_score != null ? `${fmtScore(s.average_score, s.total_points)} คะแนน` : ""} />
              <Stat Icon={LuTimer} label="เวลาทำเฉลี่ย" value={fmtDuration(s.average_duration_seconds)} />
            </div>
          </section>

          <div className="flex gap-1 border-b border-[#E5E9E7]" role="tablist">
            {[["learners", `รายบุคคล (${allLearners.length})`], ["questions", `รายข้อ (${report.questions.length})`]].map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                className={`-mb-px border-b-2 px-4 py-2.5 text-sm cursor-pointer ${tab === key ? "border-[#004643] font-bold text-[#004643]" : "border-transparent text-[#6B7773]"}`}>
                {label}
              </button>
            ))}
          </div>

          {tab === "learners" && (
            <section className="rounded-[16px] border border-[#E5E9E7] bg-white p-4 shadow-2xs space-y-3">
              {allLearners.length === 0 ? (
                <EmptyBox text="ยังไม่มีผู้เรียนส่งแบบทดสอบนี้" />
              ) : (
                <>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <label className="relative block sm:w-80">
                      <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7773]" aria-hidden="true" />
                      <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาชื่อหรืออีเมลผู้เรียน"
                        aria-label="ค้นหาชื่อหรืออีเมลผู้เรียน"
                        className="w-full rounded-xl border border-[#E5E9E7] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#ABD1C6]" />
                    </label>
                    <p className="text-[11px] text-[#6B7773]">คะแนน เวลา และวันที่ส่ง แสดงจากครั้งที่ดีที่สุดของผู้เรียน</p>
                  </div>
                  {learners.length === 0 ? (
                    <EmptyBox text="ไม่พบผู้เรียนที่ตรงกับคำค้น" />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="border-b border-[#E5E9E7] text-left text-xs text-[#6B7773]">
                            <th className="py-2 pr-3 font-semibold">ชื่อ</th>
                            <th className="px-3 py-2 font-semibold">อีเมล</th>
                            <th className="px-3 py-2 font-semibold text-center">คะแนน</th>
                            <th className="px-3 py-2 font-semibold text-center">เปอร์เซ็นต์</th>
                            <th className="px-3 py-2 font-semibold">สถานะ</th>
                            <th className="px-3 py-2 font-semibold">เวลาที่ใช้</th>
                            <th className="px-3 py-2 font-semibold">วันที่ส่ง</th>
                            <th className="px-3 py-2 font-semibold text-center">จำนวนครั้ง</th>
                            <th className="px-3 py-2" aria-label="การดำเนินการ" />
                          </tr>
                        </thead>
                        <tbody>
                          {learners.map((l) => (
                            <tr key={l.user_id} className="border-b border-[#E5E9E7]/70 hover:bg-[#FAFAFA]">
                              <td className="py-2 pr-3 font-semibold text-[#26332F]">{l.name}</td>
                              <td className="px-3 py-2 text-xs text-[#6B7773]">{l.email || "-"}</td>
                              <td className="px-3 py-2 text-center font-mono">{fmtScore(l.best_score, l.best_total_score)}</td>
                              <td className="px-3 py-2 text-center font-mono font-bold">{fmtPercent(l.best_percentage)}</td>
                              <td className="px-3 py-2">
                                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${l.is_passed ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
                                  {l.is_passed ? "ผ่าน" : "ไม่ผ่าน"}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-xs whitespace-nowrap">{fmtDuration(l.best_duration_seconds)}</td>
                              <td className="px-3 py-2 text-xs text-[#6B7773] whitespace-nowrap">{fmtDateTime(l.best_submitted_at || l.last_submitted_at)}</td>
                              <td className="px-3 py-2 text-center">{l.attempts_count}</td>
                              <td className="px-3 py-2 text-right">
                                <button type="button" onClick={() => setViewing(l)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E7] bg-white px-2.5 py-1 text-xs font-bold text-[#004643] hover:bg-[#FAFAFA] cursor-pointer whitespace-nowrap">
                                  <LuEye className="h-3.5 w-3.5" aria-hidden="true" /> ดูรายละเอียด
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {tab === "questions" && (
            <section className="space-y-3">
              {noQuestions ? (
                <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-4 shadow-2xs"><EmptyBox text="แบบทดสอบนี้ยังไม่มีข้อสอบ" /></div>
              ) : (
                <>
                  {!hasSubmissions && (
                    <p className="rounded-2xl border border-[#E5E9E7] bg-white p-3 text-sm text-[#6B7773]">
                      ยังไม่มีผู้เรียนส่งแบบทดสอบนี้ สถิติรายข้อจะแสดงเมื่อมีการส่ง
                    </p>
                  )}
                  {report.questions.map((q, i) => (
                    <QuestionStatsCard key={q.question_id} question={q} index={i} total={report.questions.length} hasSubmissions={hasSubmissions} />
                  ))}
                </>
              )}
            </section>
          )}
        </>
      )}

      <LearnerResultModal quizId={quizId} learner={viewing} passingScore={s?.passing_score} onClose={() => setViewing(null)} />
    </div>
  );
}

function Stat({ Icon, label, value, sub, tone = "" }) {
  return (
    <div className="rounded-2xl border border-[#E5E9E7] p-3">
      <p className="flex items-center gap-1.5 text-[11px] text-[#6B7773]">
        <Icon className="h-4 w-4 text-[#004643]" aria-hidden="true" /> {label}
      </p>
      <p className={`mt-1 text-lg font-black ${tone || "text-[#26332F]"}`}>{value}</p>
      {sub && <p className="text-[11px] text-[#6B7773]">{sub}</p>}
    </div>
  );
}

function EmptyBox({ text }) {
  return <p className="py-10 text-center text-sm text-[#6B7773]">{text}</p>;
}

function ErrorBox({ message, onRetry }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
      <span>{message}</span>
      <button type="button" onClick={onRetry}
        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-bold cursor-pointer">
        <LuRefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> ลองใหม่
      </button>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="กำลังโหลดผลการทดสอบ">
      <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs">
        <div className="h-5 w-48 animate-pulse rounded bg-[#E5E9E7]" />
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-[#FAFAFA] border border-[#E5E9E7]" />)}
        </div>
      </div>
      <p className="text-center text-sm text-[#6B7773]">กำลังโหลด...</p>
    </div>
  );
}

export default QuizResults;
