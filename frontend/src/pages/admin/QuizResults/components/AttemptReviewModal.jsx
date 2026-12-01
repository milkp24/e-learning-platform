import { useEffect, useState } from "react";
import { LuX } from "react-icons/lu";
import quizService from "../../../../features/quizzes/services/quizService";
import ExamReviewSection from "../../../../features/quizzes/components/ExamReviewSection";

/** AttemptReviewModal — เฉลยและคำตอบของผู้เรียนในการทำครั้งที่เลือก */
function AttemptReviewModal({ quizId, attempt, learnerName, onClose }) {
  const [reviews, setReviews] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!attempt) return undefined;
    let cancelled = false;
    setReviews(null);
    setError("");
    quizService
      .getAttemptReview(quizId, attempt.attempt_id)
      .then((d) => !cancelled && setReviews(d.reviews || []))
      .catch((err) => !cancelled && setError(err.response?.data?.message || "โหลดเฉลยไม่สำเร็จ กรุณาลองใหม่"));
    return () => {
      cancelled = true;
    };
  }, [quizId, attempt]);

  if (!attempt) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E9E7] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#26332F]">คำตอบของ {learnerName}</h2>
            <p className="text-xs text-[#6B7773]">
              ครั้งที่ {attempt.attempt_no} · {attempt.percentage ?? "-"}% · {attempt.is_passed ? "ผ่าน" : "ไม่ผ่าน"}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#6B7773] hover:bg-[#FAFAFA] cursor-pointer" aria-label="ปิด">
            <LuX className="h-5 w-5" />
          </button>
        </div>
        {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
        {!reviews && !error && <p className="text-sm text-[#6B7773]">กำลังโหลด...</p>}
        {reviews && <ExamReviewSection reviews={reviews} />}
      </div>
    </div>
  );
}

export default AttemptReviewModal;
