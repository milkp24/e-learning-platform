import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LuChartColumn, LuUsers, LuCircleCheck, LuTarget, LuTimer, LuChevronDown, LuChevronRight, LuSearch, LuEye,
} from "react-icons/lu";
import quizService from "../../../features/quizzes/services/quizService";
import AttemptReviewModal from "./components/AttemptReviewModal";

// ======================================================
// QuizResults — หน้าผลการทดสอบและ Feedback (Phase 2 1.4)
// - เลือกแบบทดสอบ (กรองตามหลักสูตร) แล้วดูภาพรวม: จำนวนส่ง ผู้ทำ อัตราผ่าน คะแนนเฉลี่ย เวลาเฉลี่ย
// - แท็บ "รายบุคคล": คะแนนดีที่สุด/ล่าสุด สถานะผ่าน ประวัติทุกครั้ง และเปิดดูเฉลย+คำอธิบายของแต่ละครั้ง
// - แท็บ "รายข้อ": จำนวนตอบถูก/ผิด ความแม่นยำ และสัดส่วนการเลือกแต่ละตัวเลือก
// ใช้ได้ทั้งผู้สอน (/instructor/quiz-results) และผู้ดูแล (/admin/quiz-results) Backend กรองสิทธิ์ซ้ำ
// ======================================================

const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "-");
const fmtDuration = (secs) => {
  if (secs == null) return "-";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")} นาที`;
};
const TYPE_LABELS = {
  multiple_choice: "ปรนัย", true_false: "ถูก/ผิด", image_choice: "เลือกรูปภาพ", matching: "จับคู่",
  ordering: "เรียงลำดับ", short_answer: "พิมพ์คำตอบ", scenario: "สถานการณ์", simulation: "จำลอง", architecture_builder: "สถาปัตยกรรม",
};

function QuizResults() {
  const [params, setParams] = useSearchParams();
  const quizId = params.get("quiz") || "";
  const [quizzes, setQuizzes] = useState([]);
  const [courseFilter, setCourseFilter] = useState("all");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("learners");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [reviewing, setReviewing] = useState(null);

  useEffect(() => {
    quizService
      .getQuizzes()
      .then((d) => setQuizzes(d.quizzes || []))
      .catch(() => setQuizzes([]));
  }, []);

  useEffect(() => {
    if (!quizId) {
      setReport(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    setExpanded(null);
    quizService
      .getQuizReport(quizId)
      .then((d) => !cancelled && setReport(d))
      .catch((err) => !cancelled && setError(err.response?.data?.message || "โหลดผลการทดสอบไม่สำเร็จ กรุณาลองใหม่"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [quizId]);

  const courses = useMemo(
    () => [...new Map(quizzes.filter((q) => q.course_id).map((q) => [q.course_id, q.course_title])).entries()],
    [quizzes]
  );
  const quizOptions = quizzes.filter((q) => courseFilter === "all" || q.course_id === courseFilter);
  const learners = (report?.learners || []).filter((l) =>
    `${l.name} ${l.email}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const s = report?.summary;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#26332F]">ผลการทดสอบ</h1>
        <p className="text-sm text-[#6B7773]">ดูคะแนน สถานะผ่าน/ไม่ผ่าน ประวัติการทำ และเฉลยของผู้เรียนแต่ละคน</p>
      </div>

      {/* เลือกแบบทดสอบ */}
      <div className="flex flex-col gap-3 rounded-[16px] border border-[#E5E9E7] bg-white p-4 shadow-2xs sm:flex-row">
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="กรองตามหลักสูตร"
          className="rounded-xl border border-[#E5E9E7] px-3 py-2.5 text-sm cursor-pointer sm:w-64">
          <option value="all">ทุกหลักสูตร</option>
          {courses.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
        <select value={quizId} onChange={(e) => setParams(e.target.value ? { quiz: e.target.value } : {})} aria-label="เลือกแบบทดสอบ"
          className="flex-1 rounded-xl border border-[#E5E9E7] px-3 py-2.5 text-sm cursor-pointer">
          <option value="">-- เลือกแบบทดสอบ --</option>
          {quizOptions.map((q) => (
            <option key={q.quiz_id} value={q.quiz_id}>
              {q.title} ({q.course_title}{q.lesson_title ? ` · ${q.lesson_title}` : ""})
            </option>
          ))}
        </select>
      </div>

      {!quizId && (
        <div className="rounded-[16px] border border-dashed border-[#E5E9E7] bg-white p-12 text-center text-sm text-[#6B7773]">
          เลือกแบบทดสอบเพื่อดูผลการทดสอบ
        </div>
      )}
      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      {loading && <p className="py-8 text-center text-sm text-[#6B7773]">กำลังโหลด...</p>}

      {report && !loading && (
        <>
          <section className="rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#26332F]">{report.quiz.title}</h2>
              <p className="text-xs text-[#6B7773]">
                {report.quiz.course_title}{report.quiz.lesson_title ? ` · ท้ายบท ${report.quiz.lesson_title}` : ""} · {report.quiz.questions_count} ข้อ · เกณฑ์ผ่าน {s.passing_score}%
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Stat Icon={LuChartColumn} label="ส่งทั้งหมด" value={`${s.submissions} ครั้ง`} />
              <Stat Icon={LuUsers} label="ผู้ทำแบบทดสอบ" value={`${s.learners} คน`} />
              <Stat Icon={LuCircleCheck} label="ผ่าน / ไม่ผ่าน" value={`${s.passed} / ${s.failed}`} sub={s.pass_rate != null ? `อัตราผ่าน ${s.pass_rate}%` : ""} />
              <Stat Icon={LuTarget} label="คะแนนเฉลี่ย" value={s.average_percentage != null ? `${s.average_percentage}%` : "-"} />
              <Stat Icon={LuTimer} label="เวลาทำเฉลี่ย" value={fmtDuration(s.average_duration_seconds)} />
            </div>
          </section>

          <div className="flex gap-1 border-b border-[#E5E9E7]">
            {[["learners", "รายบุคคล"], ["questions", "รายข้อ"]].map(([key, label]) => (
              <button key={key} type="button" onClick={() => setTab(key)} aria-current={tab === key ? "page" : undefined}
                className={`-mb-px border-b-2 px-4 py-2.5 text-sm cursor-pointer ${tab === key ? "border-[#004643] font-bold text-[#004643]" : "border-transparent text-[#6B7773]"}`}>
                {label}
              </button>
            ))}
          </div>

          {tab === "learners" && (
            <section className="rounded-[16px] border border-[#E5E9E7] bg-white p-4 shadow-2xs space-y-3">
              <label className="relative block sm:max-w-xs">
                <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7773]" aria-hidden="true" />
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาชื่อหรืออีเมลผู้เรียน"
                  className="w-full rounded-xl border border-[#E5E9E7] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#ABD1C6]" />
              </label>
              {learners.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#6B7773]">{search ? "ไม่พบผู้เรียนที่ตรงกับคำค้น" : "ยังไม่มีผู้เรียนส่งแบบทดสอบนี้"}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E5E9E7] text-left text-xs text-[#6B7773]">
                        <th className="w-8" />
                        <th className="py-2 pr-3 font-semibold">ผู้เรียน</th>
                        <th className="px-3 py-2 font-semibold text-center">จำนวนครั้ง</th>
                        <th className="px-3 py-2 font-semibold text-center">คะแนนดีที่สุด</th>
                        <th className="px-3 py-2 font-semibold text-center">ครั้งล่าสุด</th>
                        <th className="px-3 py-2 font-semibold">สถานะ</th>
                        <th className="px-3 py-2 font-semibold">ส่งล่าสุด</th>
                      </tr>
                    </thead>
                    <tbody>
                      {learners.map((l) => {
                        const open = expanded === l.user_id;
                        return (
                          <Fragment key={l.user_id}>
                            <tr className="border-b border-[#E5E9E7]/70 hover:bg-[#FAFAFA] cursor-pointer" onClick={() => setExpanded(open ? null : l.user_id)}>
                              <td className="py-2 text-[#6B7773]">
                                <button type="button" aria-expanded={open} aria-label={open ? "ซ่อนประวัติ" : "ดูประวัติ"} className="p-1 cursor-pointer">
                                  {open ? <LuChevronDown className="h-4 w-4" /> : <LuChevronRight className="h-4 w-4" />}
                                </button>
                              </td>
                              <td className="py-2 pr-3">
                                <p className="font-semibold text-[#26332F]">{l.name}</p>
                                <p className="text-[11px] text-[#6B7773]">{l.email}</p>
                              </td>
                              <td className="px-3 py-2 text-center">{l.attempts_count}</td>
                              <td className="px-3 py-2 text-center font-mono font-bold">{l.best_percentage ?? "-"}%</td>
                              <td className="px-3 py-2 text-center font-mono">{l.latest_percentage ?? "-"}%</td>
                              <td className="px-3 py-2">
                                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${l.is_passed ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
                                  {l.is_passed ? "ผ่าน" : "ไม่ผ่าน"}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-xs text-[#6B7773] whitespace-nowrap">{fmtDateTime(l.last_submitted_at)}</td>
                            </tr>
                            {open && (
                              <tr className="bg-[#FAFAFA]">
                                <td />
                                <td colSpan={6} className="py-2 pr-3">
                                  <table className="w-full text-xs">
                                    <thead>
                                      <tr className="text-left text-[#6B7773]">
                                        <th className="py-1">ครั้งที่</th><th className="py-1">ส่งเมื่อ</th><th className="py-1">คะแนน</th>
                                        <th className="py-1">ผล</th><th className="py-1">เวลาที่ใช้</th><th className="py-1 text-right">เฉลย</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {l.attempts.map((a) => (
                                        <tr key={a.attempt_id} className="border-t border-[#E5E9E7]/70">
                                          <td className="py-1.5">{a.attempt_no}</td>
                                          <td className="py-1.5">{fmtDateTime(a.submitted_at)}</td>
                                          <td className="py-1.5 font-mono">{a.score ?? "-"}/{a.total_score ?? "-"} ({a.percentage ?? "-"}%)</td>
                                          <td className="py-1.5">{a.status === "expired" || a.status === "time_expired" ? "หมดเวลา" : a.is_passed ? "ผ่าน" : "ไม่ผ่าน"}</td>
                                          <td className="py-1.5">{fmtDuration(a.duration_seconds)}</td>
                                          <td className="py-1.5 text-right">
                                            <button type="button" onClick={(e) => { e.stopPropagation(); setReviewing({ attempt: a, name: l.name }); }}
                                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E7] bg-white px-2 py-1 font-bold text-[#004643] hover:bg-[#FAFAFA] cursor-pointer">
                                              <LuEye className="h-3.5 w-3.5" aria-hidden="true" /> ดูคำตอบ
                                            </button>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === "questions" && (
            <section className="space-y-3">
              {report.questions.map((q, i) => (
                <div key={q.question_id} className="rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7773]">
                    <span className="font-bold text-[#26332F]">ข้อที่ {i + 1} จาก {report.questions.length}</span>
                    <span>{TYPE_LABELS[q.question_type] || q.question_type} · {q.points} คะแนน</span>
                  </div>
                  <p className="font-semibold text-[#26332F] whitespace-pre-wrap">{q.question_text}</p>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <span className="text-emerald-700">ตอบถูก <b>{q.correct}</b></span>
                    <span className="text-rose-700">ตอบผิด <b>{q.incorrect}</b></span>
                    {q.unanswered > 0 && <span className="text-[#6B7773]">ไม่ได้ตอบ <b>{q.unanswered}</b></span>}
                    <span className="text-[#26332F]">ความแม่นยำ <b>{q.accuracy ?? "-"}%</b></span>
                  </div>
                  {q.options && (
                    <div className="space-y-2">
                      {q.options.map((o) => (
                        <div key={o.option_id}>
                          <div className="flex justify-between text-xs">
                            <span className={o.is_correct ? "font-bold text-emerald-800" : "text-[#26332F]"}>
                              {o.option_text}{o.is_correct ? " (เฉลย)" : ""}
                            </span>
                            <span className="text-[#6B7773]">{o.responses} คน · {o.percent}%</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#E5E9E7]">
                            <div className={`h-full ${o.is_correct ? "bg-emerald-500" : "bg-[#ABD1C6]"}`} style={{ width: `${o.percent}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {report.questions.length === 0 && <p className="py-8 text-center text-sm text-[#6B7773]">แบบทดสอบนี้ยังไม่มีคำถาม</p>}
            </section>
          )}
        </>
      )}

      <AttemptReviewModal quizId={quizId} attempt={reviewing?.attempt} learnerName={reviewing?.name} onClose={() => setReviewing(null)} />
    </div>
  );
}

function Stat({ Icon, label, value, sub }) {
  return (
    <div className="rounded-2xl border border-[#E5E9E7] p-3">
      <p className="flex items-center gap-1.5 text-[11px] text-[#6B7773]">
        <Icon className="h-4 w-4 text-[#004643]" aria-hidden="true" /> {label}
      </p>
      <p className="mt-1 text-lg font-black text-[#26332F]">{value}</p>
      {sub && <p className="text-[11px] text-[#6B7773]">{sub}</p>}
    </div>
  );
}

export default QuizResults;
