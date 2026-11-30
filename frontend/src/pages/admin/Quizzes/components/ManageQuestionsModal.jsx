import { useState, useEffect, useCallback } from "react";
import {
  LuX,
  LuPlus,
  LuPencil,
  LuTrash2,
  LuCheck,
  LuCircleHelp,
  LuListOrdered,
  LuShuffle,
} from "react-icons/lu";
import quizService from "../../../../features/quizzes/services/quizService";
import QuestionEditorModal from "./QuestionEditorModal";
import ConfirmDialog from "../../../../components/common/ConfirmDialog";
import { notify } from "../../../../store/useToastStore";
import { resolveMediaUrl } from "../../../../utils/mediaUrl";

/**
 * ManageQuestionsModal Component
 * ป๊อปอัปจัดการชุดข้อสอบในแบบทดสอบสำหรับผู้สอนและแอดมิน
 * สามารถ: ดูรายการคำถาม, เพิ่มคำถาม, แก้ไขคำถาม, ลบคำถาม
 * ปฏิบัติตาม Jade Design System
 */
function ManageQuestionsModal({
  isOpen,
  onClose,
  quiz,
  onQuestionsUpdated,
}) {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Modals inside manage questions
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [savingQuestion, setSavingQuestion] = useState(false);

  const [deletingQuestion, setDeletingQuestion] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadQuestions = useCallback(async () => {
    if (!quiz?.quiz_id) return;
    setLoading(true);
    setError(null);
    try {
      // ดึงแบบทดสอบในโหมด manage เพื่อให้ได้เฉลยและตัวเลือกครบถ้วน
      const data = await quizService.getQuiz(quiz.quiz_id, "manage");
      setQuestions(data.questions || []);
    } catch (err) {
      setError(err.response?.data?.message || "ไม่สามารถโหลดรายการคำถามได้");
    } finally {
      setLoading(false);
    }
  }, [quiz?.quiz_id]);

  useEffect(() => {
    if (isOpen && quiz?.quiz_id) {
      loadQuestions();
    }
  }, [isOpen, quiz?.quiz_id, loadQuestions]);

  if (!isOpen || !quiz) return null;

  const handleOpenAdd = () => {
    setEditingQuestion(null);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (q) => {
    setEditingQuestion(q);
    setIsEditorOpen(true);
  };

  const handleSaveQuestion = async (formData) => {
    setSavingQuestion(true);
    setError(null);
    try {
      if (editingQuestion?.question_id) {
        await quizService.updateQuestion(
          quiz.quiz_id,
          editingQuestion.question_id,
          formData
        );
      } else {
        await quizService.addQuestion(quiz.quiz_id, formData);
      }
      setIsEditorOpen(false);
      setEditingQuestion(null);
      await loadQuestions();
      onQuestionsUpdated?.();
    } catch (err) {
      notify.error(err.response?.data?.message || "บันทึกข้อสอบไม่สำเร็จ");
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!deletingQuestion) return;
    setIsDeleting(true);
    try {
      await quizService.deleteQuestion(quiz.quiz_id, deletingQuestion.question_id);
      setDeletingQuestion(null);
      await loadQuestions();
      onQuestionsUpdated?.();
    } catch (err) {
      notify.error(err.response?.data?.message || "ลบข้อสอบไม่สำเร็จ");
    } finally {
      setIsDeleting(false);
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case "multiple_choice":
      case "true_false":
      case "image_choice":
        return <LuCircleHelp className="h-4 w-4" />;
      case "matching":
        return <LuShuffle className="h-4 w-4" />;
      case "ordering":
        return <LuListOrdered className="h-4 w-4" />;
      default:
        return <LuCircleHelp className="h-4 w-4" />;
    }
  };

  const getTypeBadge = (type) => {
    switch (type) {
      case "multiple_choice":
        return "ปรนัย (Multiple Choice)";
      case "true_false":
        return "ถูก / ผิด (True / False)";
      case "image_choice":
        return "เลือกรูปภาพ (Image Choice)";
      case "matching":
        return "จับคู่ (Matching)";
      case "ordering":
        return "เรียงลำดับ (Ordering)";
      case "short_answer":
        return "พิมพ์คำตอบ (Short Answer)";
      default:
        return type;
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
                จัดการคำถาม
              </span>
              <span className="text-xs text-[#6B7773] font-medium">
                {questions.length} ข้อ
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#26332F]">
              {quiz.title}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ABD1C6] px-4 py-2 text-xs sm:text-sm font-bold text-[#26332F] hover:bg-[#9bc3b7] transition cursor-pointer shadow-2xs"
            >
              <LuPlus className="h-4 w-4" />
              <span>เพิ่มคำถาม</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#6B7773] hover:text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
            >
              <LuX className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {loading ? (
            <div className="py-12 text-center text-sm font-semibold text-[#6B7773]">
              กำลังโหลดรายการคำถาม...
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 text-sm">
              {error}
            </div>
          ) : questions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E9E7] p-12 text-center">
              <p className="text-sm font-semibold text-[#6B7773] mb-3">
                ยังไม่มีข้อสอบในแบบทดสอบนี้
              </p>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#26332F] px-4 py-2 text-xs font-bold text-white hover:bg-[#26332F]/90 transition cursor-pointer shadow-xs"
              >
                <LuPlus className="h-4 w-4" />
                <span>เพิ่มคำถามแรก</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((q, idx) => (
                <div
                  key={q.question_id || idx}
                  className="rounded-2xl border border-[#E5E9E7] bg-white p-4.5 hover:border-[#ABD1C6] transition shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#FAFAFA] border border-[#E5E9E7] px-2 py-0.5 text-[11px] font-bold text-[#26332F]">
                            {getTypeIcon(q.question_type)}
                            <span>{getTypeBadge(q.question_type)}</span>
                          </span>
                          <span className="rounded-md bg-[#ABD1C6]/20 px-2 py-0.5 text-[11px] font-bold text-[#26332F]">
                            {q.points ?? 1} คะแนน
                          </span>
                        </div>
                        <h4 className="mt-1 text-sm sm:text-base font-bold text-[#26332F] leading-relaxed">
                          {q.question_text}
                        </h4>
                        {q.image_url && (
                          <div className="mt-2 max-w-[120px] rounded-lg overflow-hidden border border-[#E5E9E7] p-1 bg-[#FAFAFA]">
                            <img
                              src={resolveMediaUrl(q.image_url)}
                              alt="Question Thumbnail"
                              className="h-14 w-auto object-contain rounded"
                              onError={(e) => {
                                e.target.style.display = "none";
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(q)}
                        className="p-2 rounded-lg text-[#26332F] hover:bg-[#ABD1C6]/30 transition cursor-pointer"
                        title="แก้ไขคำถาม"
                      >
                        <LuPencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingQuestion(q)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="ลบคำถาม"
                      >
                        <LuTrash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* ตัวเลือกสรุป */}
                  {q.options && q.options.length > 0 && (
                    <div className="pl-10 space-y-1.5 text-xs">
                      {q.question_type === "multiple_choice" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt) => (
                            <div
                              key={opt.option_id}
                              className={`flex items-center gap-2 p-2 rounded-lg border ${
                                opt.is_correct
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 font-bold"
                                  : "border-[#E5E9E7] bg-[#FAFAFA] text-[#6B7773]"
                              }`}
                            >
                              {opt.is_correct && (
                                <LuCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                              )}
                              <span className="truncate">{opt.option_text}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {q.question_type === "matching" && (
                        <div className="space-y-1">
                          {q.options.map((opt, oIdx) => (
                            <div
                              key={opt.option_id || oIdx}
                              className="p-1.5 rounded-md bg-[#FAFAFA] border border-[#E5E9E7] text-[#26332F] font-mono text-[11px]"
                            >
                              {opt.option_text}
                            </div>
                          ))}
                        </div>
                      )}

                      {q.question_type === "short_answer" && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-bold text-[#6B7773]">คำตอบที่ยอมรับ:</span>
                          {q.options.map((opt, oIdx) => (
                            <span
                              key={opt.option_id || oIdx}
                              className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 font-semibold text-emerald-800"
                            >
                              {opt.option_text}
                            </span>
                          ))}
                        </div>
                      )}

                      {(q.video_url || q.code_snippet) && (
                        <div className="text-[11px] text-[#6B7773]">
                          {q.video_url && <span className="mr-2">มีวิดีโอประกอบ</span>}
                          {q.code_snippet && <span>มีตัวอย่างโค้ด ({q.code_language || "plaintext"})</span>}
                        </div>
                      )}

                      {q.question_type === "ordering" && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {q.options.map((opt, oIdx) => (
                            <span
                              key={opt.option_id || oIdx}
                              className="inline-flex items-center gap-1 rounded-md bg-[#FAFAFA] border border-[#E5E9E7] px-2 py-1 text-[11px] font-semibold text-[#26332F]"
                            >
                              <span className="font-mono text-[#6B7773]">#{oIdx + 1}</span>
                              <span>{opt.option_text}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* คำอธิบาย */}
                  {q.explanation && (
                    <div className="pl-10 text-xs text-[#6B7773] italic">
                      คำอธิบายเฉลย: {q.explanation}
                    </div>
                  )}
                </div>
              ))}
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

      {/* Question Editor Modal */}
      <QuestionEditorModal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        initialQuestion={editingQuestion}
        onSubmit={handleSaveQuestion}
        loading={savingQuestion}
      />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingQuestion)}
        onClose={() => setDeletingQuestion(null)}
        onConfirm={handleDeleteQuestion}
        title="ยืนยันการลบข้อคำถาม"
        message={`ต้องการลบคำถาม "${deletingQuestion?.question_text}" ออกจากแบบทดสอบหรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้`}
        confirmText={isDeleting ? "กำลังลบ..." : "ยืนยันการลบ"}
        cancelText="ยกเลิก"
        isDestructive={true}
      />
    </div>
  );
}

export default ManageQuestionsModal;
