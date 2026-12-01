import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LuClipboardCheck, LuCircleCheck, LuTarget, LuCode, LuAward, LuEye, LuX } from "react-icons/lu";
import { getMyResults } from "../../../services/myResultsService";
import quizService from "../../../features/quizzes/services/quizService";
import ExamReviewSection from "../../../features/quizzes/components/ExamReviewSection";

// ======================================================
// MyResults — "ผลการเรียนของฉัน" (Phase 2)
// รวมผลแบบทดสอบและแบบฝึกหัดทุกคอร์สที่ผู้เรียนเคยส่ง พร้อมเปิดดูเฉลยครั้งล่าสุดของแบบทดสอบ
// ======================================================

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "-");

function StatusBadge({ passed }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${passed ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
      {passed ? "ผ่าน" : "ยังไม่ผ่าน"}
    </span>
  );
}

function MyResults() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("quizzes");
  const [review, setReview] = useState(null); // { quiz, reviews, error }

  useEffect(() => {
    getMyResults()
      .then(setData)
      .catch((err) => setError(err.response?.data?.message || "โหลดผลการเรียนไม่สำเร็จ กรุณาลองใหม่"));
  }, []);

  const openReview = async (quiz) => {
    setReview({ quiz, reviews: null, error: "" });
    try {
      const d = await quizService.getAnswerReview(quiz.quiz_id);
      setReview({ quiz, reviews: d.reviews || [], error: "" });
    } catch (err) {
      setReview({ quiz, reviews: null, error: err.response?.data?.message || "โหลดเฉลยไม่สำเร็จ" });
    }
  };

  const s = data?.summary;
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-black text-[#26332F]">ผลการเรียนของฉัน</h1>
        <p className="text-sm text-[#6B7773]">คะแนนแบบทดสอบและแบบฝึกหัดทุกคอร์สที่คุณเคยส่ง</p>
      </div>

      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      {!data && !error && <p className="py-8 text-center text-sm text-[#6B7773]">กำลังโหลด...</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat Icon={LuClipboardCheck} label="แบบทดสอบที่ทำ" value={`${s.quizzes_taken} ชุด`} />
            <Stat Icon={LuCircleCheck} label="แบบทดสอบที่ผ่าน" value={`${s.quizzes_passed} ชุด`} />
            <Stat Icon={LuTarget} label="คะแนนเฉลี่ย (ครั้งที่ดีที่สุด)" value={s.average_best_percentage != null ? `${s.average_best_percentage}%` : "-"} />
            <Stat Icon={LuAward} label="แบบฝึกหัดที่ทำ" value={`${s.exercises_done} ชุด · ${s.xp_from_exercises} XP`} />
          </div>

          <div className="flex gap-1 border-b border-[#E5E9E7]">
            {[["quizzes", "แบบทดสอบ"], ["exercises", "แบบฝึกหัด"]].map(([key, label]) => (
              <button key={key} type="button" onClick={() => setTab(key)} aria-current={tab === key ? "page" : undefined}
                className={`-mb-px border-b-2 px-4 py-2.5 text-sm cursor-pointer ${tab === key ? "border-[#004643] font-bold text-[#004643]" : "border-transparent text-[#6B7773]"}`}>
                {label}
              </button>
            ))}
          </div>

          <section className="overflow-x-auto rounded-[16px] border border-[#E5E9E7] bg-white p-4 shadow-2xs">
            {tab === "quizzes" ? (
              data.quizzes.length === 0 ? (
                <Empty text="คุณยังไม่เคยส่งแบบทดสอบ" />
              ) : (
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E9E7] text-left text-xs text-[#6B7773]">
                      <th className="py-2 pr-3 font-semibold">แบบทดสอบ</th>
                      <th className="px-3 py-2 font-semibold text-center">ครั้งที่ทำ</th>
                      <th className="px-3 py-2 font-semibold text-center">คะแนนดีที่สุด</th>
                      <th className="px-3 py-2 font-semibold text-center">ครั้งล่าสุด</th>
                      <th className="px-3 py-2 font-semibold">สถานะ</th>
                      <th className="px-3 py-2 font-semibold">ส่งล่าสุด</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.quizzes.map((q) => (
                      <tr key={q.quiz_id} className="border-b border-[#E5E9E7]/70">
                        <td className="py-2 pr-3">
                          <p className="font-semibold text-[#26332F]">{q.title}</p>
                          <p className="text-[11px] text-[#6B7773]">{q.course_title}{q.lesson_title ? ` · ${q.lesson_title}` : ""}</p>
                        </td>
                        <td className="px-3 py-2 text-center">{q.attempts}{q.max_attempts ? `/${q.max_attempts}` : ""}</td>
                        <td className="px-3 py-2 text-center font-mono font-bold">{q.best_percentage ?? "-"}%</td>
                        <td className="px-3 py-2 text-center font-mono">{q.latest_percentage ?? "-"}%</td>
                        <td className="px-3 py-2"><StatusBadge passed={q.is_passed} /></td>
                        <td className="px-3 py-2 text-xs text-[#6B7773] whitespace-nowrap">{fmtDate(q.last_submitted_at)}</td>
                        <td className="px-3 py-2 text-right">
                          <button type="button" onClick={() => openReview(q)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E7] px-2.5 py-1 text-xs font-bold text-[#004643] hover:bg-[#FAFAFA] cursor-pointer whitespace-nowrap">
                            <LuEye className="h-3.5 w-3.5" aria-hidden="true" /> ดูเฉลย
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : data.exercises.length === 0 ? (
              <Empty text="คุณยังไม่เคยส่งแบบฝึกหัด" />
            ) : (
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E5E9E7] text-left text-xs text-[#6B7773]">
                    <th className="py-2 pr-3 font-semibold">แบบฝึกหัด</th>
                    <th className="px-3 py-2 font-semibold text-center">ครั้งที่ทำ</th>
                    <th className="px-3 py-2 font-semibold text-center">คะแนนดีที่สุด</th>
                    <th className="px-3 py-2 font-semibold text-center">XP</th>
                    <th className="px-3 py-2 font-semibold">สถานะ</th>
                    <th className="px-3 py-2 font-semibold">ส่งล่าสุด</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {data.exercises.map((e) => (
                    <tr key={e.exercise_id} className="border-b border-[#E5E9E7]/70">
                      <td className="py-2 pr-3">
                        <p className="font-semibold text-[#26332F]">{e.title}</p>
                        <p className="text-[11px] text-[#6B7773]">{e.course_title}{e.lesson_title ? ` · ${e.lesson_title}` : ""}</p>
                      </td>
                      <td className="px-3 py-2 text-center">{e.attempts}</td>
                      <td className="px-3 py-2 text-center font-mono">{e.best_score}/{e.total_score} ({e.best_percentage ?? "-"}%)</td>
                      <td className="px-3 py-2 text-center font-mono text-amber-800">+{e.xp_earned}</td>
                      <td className="px-3 py-2"><StatusBadge passed={e.is_passed} /></td>
                      <td className="px-3 py-2 text-xs text-[#6B7773] whitespace-nowrap">{fmtDate(e.last_submitted_at)}</td>
                      <td className="px-3 py-2 text-right">
                        {e.course_id && (
                          <Link to={`/classrooms/${e.course_id}/exercises/${e.exercise_id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E7] px-2.5 py-1 text-xs font-bold text-[#004643] hover:bg-[#FAFAFA] whitespace-nowrap">
                            <LuCode className="h-3.5 w-3.5" aria-hidden="true" /> เปิดแบบฝึกหัด
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

      {review && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E9E7] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#26332F]">เฉลย: {review.quiz.title}</h2>
                <p className="text-xs text-[#6B7773]">คำตอบของคุณในครั้งล่าสุด เทียบกับเฉลยและคำอธิบาย</p>
              </div>
              <button type="button" onClick={() => setReview(null)} className="rounded-lg p-1.5 text-[#6B7773] hover:bg-[#FAFAFA] cursor-pointer" aria-label="ปิด">
                <LuX className="h-5 w-5" />
              </button>
            </div>
            {review.error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{review.error}</div>}
            {!review.reviews && !review.error && <p className="text-sm text-[#6B7773]">กำลังโหลด...</p>}
            {review.reviews && <ExamReviewSection reviews={review.reviews} />}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-white p-4">
      <p className="flex items-center gap-1.5 text-[11px] text-[#6B7773]"><Icon className="h-4 w-4 text-[#004643]" aria-hidden="true" /> {label}</p>
      <p className="mt-1 text-lg font-black text-[#26332F]">{value}</p>
    </div>
  );
}

function Empty({ text }) {
  return <p className="py-8 text-center text-sm text-[#6B7773]">{text}</p>;
}

export default MyResults;
