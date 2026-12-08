import { useEffect, useState } from "react";
import { LuX, LuRefreshCw } from "react-icons/lu";
import quizService from "../../../../features/quizzes/services/quizService";
import ExamReviewSection from "../../../../features/quizzes/components/ExamReviewSection";
import { fmtDateTime, fmtDuration, fmtPercent, fmtScore, isExpired } from "./format";

// ======================================================
// LearnerResultModal — รายละเอียดผลการทำแบบทดสอบของผู้เรียน 1 คน
// - ประวัติการทำทุกครั้ง (แยกเป็นแท็บรายครั้ง) เปิดที่ครั้งที่ดีที่สุดก่อน
// - ครั้งที่เลือก: คะแนนรวม/เปอร์เซ็นต์ สถานะ เวลาที่ใช้ วันที่ส่ง
//   และคำถาม + คำตอบที่ผู้เรียนเลือก + เฉลย + ถูก/ผิดรายข้อ (GET /quizzes/:id/attempts/:attemptId/review)
// - ครั้งที่หมดเวลาโดยไม่ได้ส่ง ไม่มีคำตอบให้ดู จึงแจ้งแทนการเรียก API
// ======================================================
function LearnerResultModal({ quizId, learner, passingScore, onClose }) {
  const [selectedId, setSelectedId] = useState(null);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!learner) return;
    const latest = learner.attempts[learner.attempts.length - 1];
    setSelectedId(learner.best_attempt_id || latest?.attempt_id || null);
  }, [learner]);

  const attempt = learner?.attempts.find((a) => a.attempt_id === selectedId) || null;

  useEffect(() => {
    if (!attempt || isExpired(attempt)) {
      setReview(null);
      setError("");
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setReview(null);
    setError("");
    quizService
      .getAttemptReview(quizId, attempt.attempt_id)
      .then((d) => !cancelled && setReview(d))
      .catch((err) => !cancelled && setError(err.response?.data?.message || "โหลดคำตอบของครั้งนี้ไม่สำเร็จ กรุณาลองใหม่"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [quizId, attempt, reload]);

  useEffect(() => {
    if (!learner) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [learner, onClose]);

  if (!learner) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" role="dialog" aria-modal="true" aria-labelledby="learner-result-title" onClick={onClose}>
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5" onClick={(e) => e.stopPropagation()}>
        {/* หัวข้อ */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E9E7] pb-3">
          <div className="min-w-0">
            <h2 id="learner-result-title" className="text-lg font-bold text-[#26332F]">{learner.name}</h2>
            <p className="text-xs text-[#6B7773]">{learner.email || "-"}</p>
            <p className="mt-1 text-xs text-[#6B7773]">
              ทำทั้งหมด {learner.attempts_count} ครั้ง · คะแนนดีที่สุด {fmtPercent(learner.best_percentage)} ·{" "}
              <span className={learner.is_passed ? "font-bold text-emerald-700" : "font-bold text-rose-700"}>
                {learner.is_passed ? "ผ่าน" : "ไม่ผ่าน"}
              </span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#6B7773] hover:bg-[#FAFAFA] cursor-pointer" aria-label="ปิด">
            <LuX className="h-5 w-5" />
          </button>
        </div>

        {/* ประวัติการส่งแต่ละครั้ง */}
        <div>
          <p className="mb-2 text-xs font-bold text-[#26332F]">ประวัติการส่ง</p>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="เลือกครั้งที่ทำแบบทดสอบ">
            {learner.attempts.map((a) => {
              const active = a.attempt_id === selectedId;
              const tone = isExpired(a) ? "text-[#6B7773]" : a.is_passed ? "text-emerald-700" : "text-rose-700";
              return (
                <button key={a.attempt_id} type="button" role="tab" aria-selected={active} onClick={() => setSelectedId(a.attempt_id)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs cursor-pointer ${active ? "border-[#004643] bg-[#004643]/5" : "border-[#E5E9E7] hover:bg-[#FAFAFA]"}`}>
                  <span className="block font-bold text-[#26332F]">
                    ครั้งที่ {a.attempt_no}{a.attempt_id === learner.best_attempt_id ? " · ดีที่สุด" : ""}
                  </span>
                  <span className={`block ${tone}`}>{isExpired(a) ? "หมดเวลา" : `${fmtPercent(a.percentage)} · ${a.is_passed ? "ผ่าน" : "ไม่ผ่าน"}`}</span>
                </button>
              );
            })}
          </div>
        </div>

        {attempt && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Info label="คะแนนรวม" value={fmtScore(attempt.score, attempt.total_score)} />
              <Info label="เปอร์เซ็นต์" value={fmtPercent(attempt.percentage)} />
              <Info
                label="สถานะ"
                value={isExpired(attempt) ? "หมดเวลา" : attempt.is_passed ? "ผ่าน" : "ไม่ผ่าน"}
                tone={isExpired(attempt) ? "" : attempt.is_passed ? "text-emerald-700" : "text-rose-700"}
                sub={passingScore != null ? `เกณฑ์ ${fmtPercent(passingScore)}` : ""}
              />
              <Info label="ตอบถูก" value={attempt.correct_count != null ? `${attempt.correct_count} / ${attempt.question_count} ข้อ` : "-"} />
              <Info label="เวลาที่ใช้" value={fmtDuration(attempt.duration_seconds)} />
              <Info label="ส่งเมื่อ" value={fmtDateTime(attempt.submitted_at)} small />
            </div>

            {isExpired(attempt) && (
              <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 text-sm text-[#6B7773]">
                ครั้งนี้หมดเวลาก่อนผู้เรียนกดส่ง ระบบจึงไม่มีคำตอบและคะแนนของครั้งนี้
              </div>
            )}
            {loading && <p className="py-6 text-center text-sm text-[#6B7773]">กำลังโหลดคำตอบ...</p>}
            {error && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                <span>{error}</span>
                <button type="button" onClick={() => setReload((n) => n + 1)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-bold cursor-pointer">
                  <LuRefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> ลองใหม่
                </button>
              </div>
            )}
            {review && review.reviews?.length === 0 && (
              <p className="py-6 text-center text-sm text-[#6B7773]">แบบทดสอบนี้ยังไม่มีข้อสอบ</p>
            )}
            {review && review.reviews?.length > 0 && (
              <ExamReviewSection
                reviews={review.reviews}
                title={`คำตอบครั้งที่ ${attempt.attempt_no}`}
                subtitle="คำตอบที่ผู้เรียนเลือกเทียบกับเฉลย พร้อมผลถูก/ผิดรายข้อ"
                answerLabel="คำตอบของผู้เรียน:"
              />
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function Info({ label, value, sub, tone = "", small = false }) {
  return (
    <div className="rounded-2xl border border-[#E5E9E7] p-3">
      <p className="text-[11px] text-[#6B7773]">{label}</p>
      <p className={`mt-0.5 font-black ${small ? "text-xs" : "text-base"} ${tone || "text-[#26332F]"}`}>{value}</p>
      {sub && <p className="text-[11px] text-[#6B7773]">{sub}</p>}
    </div>
  );
}

export default LearnerResultModal;
