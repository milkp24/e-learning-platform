import { useState, useEffect, useCallback } from "react";
import { LuX, LuCheck, LuCircleX, LuUsers, LuClock } from "react-icons/lu";
import quizService from "../../../../features/quizzes/services/quizService";

/**
 * QuizAttemptsModal Component
 * ป๊อปอัปแสดงประวัติและผลการสอบของผู้เรียนทั้งหมดในแบบทดสอบนี้
 * ปฏิบัติตาม Jade Design System
 */
function QuizAttemptsModal({ isOpen, onClose, quiz }) {
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadAttempts = useCallback(async () => {
    if (!quiz?.quiz_id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await quizService.getQuizAttempts(quiz.quiz_id);
      setAttempts(data.attempts || []);
    } catch (err) {
      setError(err.response?.data?.message || "ไม่สามารถโหลดประวัติการสอบได้");
    } finally {
      setLoading(false);
    }
  }, [quiz?.quiz_id]);

  useEffect(() => {
    if (isOpen && quiz?.quiz_id) {
      loadAttempts();
    }
  }, [isOpen, quiz?.quiz_id, loadAttempts]);

  if (!isOpen || !quiz) return null;

  const formatDate = (isoStr) => {
    if (!isoStr) return "-";
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString("th-TH", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E9E7] shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="rounded-md bg-[#ABD1C6]/30 px-2 py-0.5 text-xs font-bold text-[#26332F]">
                ประวัติการทำข้อสอบ
              </span>
              <span className="text-xs text-[#6B7773] font-medium">
                {attempts.length} ครั้ง
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#26332F]">
              {quiz.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7773] hover:text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
          >
            <LuX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto py-4">
          {loading ? (
            <div className="py-12 text-center text-sm font-semibold text-[#6B7773]">
              กำลังโหลดประวัติการสอบ...
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 text-sm">
              {error}
            </div>
          ) : attempts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E9E7] p-12 text-center">
              <LuUsers className="h-10 w-10 text-[#6B7773]/40 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#6B7773]">
                ยังไม่มีผู้เรียนส่งคำตอบสำหรับแบบทดสอบนี้
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E5E9E7]">
              <table className="w-full text-left text-sm text-[#26332F]">
                <thead className="border-b border-[#E5E9E7] bg-[#FAFAFA] text-xs font-bold uppercase tracking-wider text-[#6B7773]">
                  <tr>
                    <th className="px-5 py-3.5">ผู้เข้าสอบ</th>
                    <th className="px-5 py-3.5">เวลาที่ส่ง</th>
                    <th className="px-5 py-3.5">คะแนนที่ได้</th>
                    <th className="px-5 py-3.5">เปอร์เซ็นต์</th>
                    <th className="px-5 py-3.5">ผลการสอบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E9E7]">
                  {attempts.map((att) => {
                    const res = att.result;
                    const isPassed = res ? Boolean(res.is_passed ?? res.passed) : false;

                    return (
                      <tr key={att.attempt_id} className="hover:bg-[#FAFAFA] transition">
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-[#26332F]">
                            {att.user_display_name || "นักเรียน"}
                          </div>
                          <div className="text-xs text-[#6B7773] font-mono">
                            {att.user_email || att.user_id}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-xs text-[#6B7773]">
                          <div className="flex items-center gap-1.5">
                            <LuClock className="h-3.5 w-3.5 text-[#26332F]" />
                            <span>{formatDate(att.submitted_at || att.started_at)}</span>
                          </div>
                        </td>

                        <td className="px-5 py-3.5 font-bold font-mono text-xs sm:text-sm text-[#26332F]">
                          {res ? `${res.score} / ${res.total_score}` : "-"}
                        </td>

                        <td className="px-5 py-3.5 font-bold font-mono text-xs sm:text-sm text-[#26332F]">
                          {res ? `${res.percentage}%` : "-"}
                        </td>

                        <td className="px-5 py-3.5">
                          {res ? (
                            isPassed ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-bold text-emerald-800">
                                <LuCheck className="h-3.5 w-3.5" />
                                ผ่าน
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-bold text-rose-800">
                                <LuCircleX className="h-3.5 w-3.5" />
                                ไม่ผ่าน
                              </span>
                            )
                          ) : (
                            <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                              กำลังทำ
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#E5E9E7] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-5 py-2.5 text-sm font-bold text-[#26332F] bg-[#FAFAFA] hover:bg-[#E5E9E7] transition cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}

export default QuizAttemptsModal;
