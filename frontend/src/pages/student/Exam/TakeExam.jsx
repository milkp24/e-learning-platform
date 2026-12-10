import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  LuBookOpen,
  LuClock,
  LuCheck,
  LuSend,
  LuChevronLeft,
  LuChevronRight,
  LuRotateCcw,
  LuArrowLeft,
  LuLock,
  LuInfo,
  LuHistory,
  LuTrophy,
} from "react-icons/lu";
import { LuTriangleAlert as LuAlertTriangle } from "react-icons/lu";
import quizService from "../../../features/quizzes/services/quizService";
import MultipleChoiceQuestion from "../../../features/quizzes/components/MultipleChoiceQuestion";
import MatchingQuestion from "../../../features/quizzes/components/MatchingQuestion";
import OrderingQuestion from "../../../features/quizzes/components/OrderingQuestion";
import ScenarioQuestion from "../../../features/quizzes/components/ScenarioQuestion";
import SimulationQuestion from "../../../features/quizzes/components/SimulationQuestion";
import ArchitectureBuilderQuestion from "../../../features/quizzes/components/ArchitectureBuilderQuestion";
import ExamResultCard from "../../../features/quizzes/components/ExamResultCard";
import ExamReviewSection from "../../../features/quizzes/components/ExamReviewSection";
import ExerciseTimer from "../../../features/exercises/components/ExerciseTimer";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import ShortAnswerQuestion from "../../../features/quizzes/components/ShortAnswerQuestion";
import QuestionMedia from "../../../features/quizzes/components/QuestionMedia";

/**
 * TakeExam Page Component
 * หน้าจอการทำแบบทดสอบสำหรับผู้เรียน (Student Examination System)
 * รองรับ:
 * - ปรนัย (Multiple Choice), ถูก/ผิด (True/False), เลือกรูปภาพ (Image Choice)
 * - จับคู่ (Matching) ทั้งข้อความและรูปภาพ
 * - เรียงลำดับ (Ordering)
 * - นับเวลาถอยหลังอิงเวลาจาก Backend (ExerciseTimer Server Source of Truth)
 * - Auto-submit เมื่อหมดเวลา 00:00 โดยไม่ถามยืนยันซ้ำ และป้องกัน Double Submission
 * - สรุปผลคะแนน เกณฑ์ผ่าน/ไม่ผ่าน เฉลยพร้อมคำอธิบาย และประวัติการทำข้อสอบ (Attempt History)
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function TakeExam() {
  const { quizId, classroomId } = useParams();
  const navigate = useNavigate();

  // State ข้อมูลแบบทดสอบ
  const [quiz, setQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [question_id]: { option_id, matches, ordered_option_ids } }
  const [attempt, setAttempt] = useState(null);

  // State การส่งคำตอบและผลการสอบ
  const [submissionResult, setSubmissionResult] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  // State ประวัติการสอบ (Attempt History)
  const [attemptHistory, setAttemptHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // State การโหลดและข้อผิดพลาด
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [attemptBlocked, setAttemptBlocked] = useState(false);
  // เริ่มรอบการทำไม่สำเร็จ: แสดงหน้าข้อผิดพลาดแทนข้อสอบ (ไม่มีรอบการทำจริง จึงห้ามให้ทำต่อ)
  const [startError, setStartError] = useState(null);

  // Ref ป้องกัน Double Submit
  const isSubmittingRef = useRef(false);

  // ดึงข้อมูลประวัติการทำข้อสอบ
  const fetchAttemptHistory = useCallback(async () => {
    if (!quizId) return;
    setLoadingHistory(true);
    try {
      const data = await quizService.getQuizAttempts(quizId);
      setAttemptHistory(data.attempts || []);
    } catch {
      // Ignore attempt history error silently
    } finally {
      setLoadingHistory(false);
    }
  }, [quizId]);

  // ดึงข้อมูลข้อสอบจาก Backend API จริง
  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setError(null);
    setStartError(null);
    try {
      // 1. ดึงข้อมูลข้อสอบแบบ Sanitized สำหรับผู้เรียน
      const data = await quizService.getQuiz(quizId);
      setQuiz(data);
      const qList = data.questions || [];
      setQuestions(qList);

      // โหลดประวัติเดิม
      fetchAttemptHistory();

      // ตรวจสอบสิทธิ์การทำข้อสอบ (Attempt Limit)
      if (data.can_attempt === false) {
        setAttemptBlocked(true);
        try {
          const latestResult = await quizService.getResult(quizId);
          const latestReview = await quizService.getAnswerReview(quizId);
          setSubmissionResult({
            ...latestResult,
            reviews: latestReview?.reviews || [],
            remaining_attempts: 0,
            max_attempts: data.max_attempts,
          });
          setIsSubmitted(true);
        } catch {
          // หากไม่มีผลสอบเดิม
        }
        setLoading(false);
        return;
      }

      // 2. เริ่ม Attempt (หรือ resume in_progress attempt เดิม)
      try {
        const attData = await quizService.startAttempt(quizId);
        setAttempt(attData.attempt);
      } catch (attErr) {
        const status = attErr.response?.status;
        if (
          status === 400 &&
          attErr.response?.data?.code === "MAX_ATTEMPTS_REACHED"
        ) {
          setAttemptBlocked(true);
          try {
            const latestResult = await quizService.getResult(quizId);
            const latestReview = await quizService.getAnswerReview(quizId);
            setSubmissionResult({
              ...latestResult,
              reviews: latestReview?.reviews || [],
              remaining_attempts: 0,
              max_attempts: data.max_attempts,
            });
            setIsSubmitted(true);
          } catch {
            setStartError(
              attErr.response?.data?.message ||
                "คุณใช้สิทธิ์ทำแบบทดสอบครบตามจำนวนที่กำหนดแล้ว"
            );
          }
          setLoading(false);
          return;
        }
        // เริ่มทำไม่สำเร็จด้วยเหตุอื่น (ล็อก / ยังไม่เปิด / ปิดแล้ว / ไม่ได้ลงทะเบียน / เซสชันหมดอายุ / ระบบขัดข้อง)
        // ห้ามแสดงข้อสอบต่อ: เดิมเงียบไว้แล้วให้ทำข้อสอบได้ทั้งที่ไม่มีรอบการทำจริง (ส่งแล้วไม่บันทึก)
        setStartError(
          attErr.response?.data?.message ||
            "ไม่สามารถเริ่มทำแบบทดสอบได้ กรุณาลองใหม่อีกครั้ง"
        );
        setLoading(false);
        return;
      }

      // Initial answers state
      const initialAnswers = {};
      qList.forEach((q) => {
        if (
          q.question_type === "multiple_choice" ||
          q.question_type === "true_false" ||
          q.question_type === "image_choice"
        ) {
          initialAnswers[q.question_id] = { option_id: null };
        } else if (q.question_type === "matching") {
          initialAnswers[q.question_id] = { matches: {} };
        } else if (q.question_type === "ordering") {
          const defaultOrder = (q.options || []).map((o) => o.option_id);
          initialAnswers[q.question_id] = { ordered_option_ids: defaultOrder };
        } else if (q.question_type === "scenario") {
          initialAnswers[q.question_id] = { option_id: null };
        } else if (q.question_type === "simulation") {
          initialAnswers[q.question_id] = { rule: "", inputs: {}, action: "Pump ON" };
        } else if (q.question_type === "architecture_builder") {
          initialAnswers[q.question_id] = { nodes: [], connections: [] };
        } else if (q.question_type === "short_answer") {
          initialAnswers[q.question_id] = { text_answer: "" };
        }
      });
      setAnswers(initialAnswers);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "ไม่สามารถโหลดข้อมูลแบบทดสอบได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setLoading(false);
    }
  }, [quizId, fetchAttemptHistory]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  // Handlers สำหรับเลือกคำตอบในแต่ละประเภทข้อสอบ
  const handleSelectMultipleChoice = (questionId, optionId) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        option_id: optionId,
      },
    }));
  };

  const handleUpdateMatches = (questionId, matchesDict) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        matches: matchesDict,
      },
    }));
  };

  const handleUpdateOrder = (questionId, orderedOptionIds) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        ordered_option_ids: orderedOptionIds,
      },
    }));
  };

  // ตรวจสอบสถานะการตอบคำถามในแต่ละข้อ
  const isQuestionAnswered = (q) => {
    const ans = answers[q.question_id];
    if (!ans) return false;
    if (
      ["multiple_choice", "true_false", "image_choice", "scenario"].includes(
        q.question_type
      )
    ) {
      return Boolean(ans.option_id);
    }
    if (q.question_type === "matching") {
      const leftCount = (q.left_items || []).length;
      const matchedCount = Object.keys(ans.matches || {}).length;
      return leftCount > 0 && matchedCount === leftCount;
    }
    if (q.question_type === "ordering") {
      return (
        Array.isArray(ans.ordered_option_ids) &&
        ans.ordered_option_ids.length > 0
      );
    }
    if (q.question_type === "simulation") {
      return Boolean(
        (ans.rule && ans.rule.trim().length > 0) ||
        ans.action ||
        (ans.inputs && Object.keys(ans.inputs).length > 0)
      );
    }
    if (q.question_type === "architecture_builder") {
      return Array.isArray(ans.connections) && ans.connections.length > 0;
    }
    if (q.question_type === "short_answer") {
      return Boolean((ans.text_answer || "").trim());
    }
    return false;
  };

  const answeredCount = questions.filter(isQuestionAnswered).length;
  const allAnswered = answeredCount === questions.length;

  // Validation และการส่งคำตอบ (Manual or Auto)
  const handlePreSubmit = () => {
    setShowConfirmSubmit(true);
  };

  const handleExecuteSubmit = useCallback(async (isAuto = false) => {
    // ป้องกัน Double Submission ทั้งระดับ State และ Ref
    if (isSubmittingRef.current || isSubmitted) {
      return;
    }

    isSubmittingRef.current = true;
    setShowConfirmSubmit(false);
    setSubmitting(true);
    setError(null);

    try {
      // แปลง answers ให้เป็น Payload ตามข้อกำหนดของ Backend API
      const formattedAnswers = questions.map((q) => {
        const userAns = answers[q.question_id] || {};
        if (
          ["multiple_choice", "true_false", "image_choice"].includes(
            q.question_type
          )
        ) {
          return {
            question_id: q.question_id,
            option_id: userAns.option_id,
          };
        }
        if (q.question_type === "matching") {
          const matchPairs = Object.entries(userAns.matches || {}).map(
            ([l, r]) => ({
              left: l,
              right: r,
            })
          );
          return {
            question_id: q.question_id,
            matches: matchPairs,
          };
        }
        if (q.question_type === "ordering") {
          return {
            question_id: q.question_id,
            ordered_option_ids:
              userAns.ordered_option_ids ||
              (q.options || []).map((o) => o.option_id),
          };
        }
        if (q.question_type === "scenario") {
          return {
            question_id: q.question_id,
            option_id: userAns.option_id,
          };
        }
        if (q.question_type === "simulation") {
          return {
            question_id: q.question_id,
            rule: userAns.rule,
            inputs: userAns.inputs,
            action: userAns.action,
          };
        }
        if (q.question_type === "architecture_builder") {
          return {
            question_id: q.question_id,
            nodes: userAns.nodes || [],
            connections: userAns.connections || [],
          };
        }
        if (q.question_type === "short_answer") {
          return {
            question_id: q.question_id,
            text_answer: (userAns.text_answer || "").trim(),
          };
        }
        return { question_id: q.question_id };
      });

      const payload = {
        attempt_id: attempt?.attempt_id,
        answers: formattedAnswers,
      };

      const resultData = await quizService.submitQuiz(quizId, payload);
      setSubmissionResult(resultData);
      setIsSubmitted(true);
      fetchAttemptHistory();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "เกิดข้อผิดพลาดในการส่งคำตอบ กรุณาลองใหม่อีกครั้ง"
      );
      isSubmittingRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }, [answers, attempt, isSubmitted, questions, quizId, fetchAttemptHistory]);

  // เมื่อเวลาหมด (Countdown = 00:00) จะส่งคำตอบอัตโนมัติทันที
  const handleAutoSubmit = useCallback(() => {
    if (isSubmitted || isSubmittingRef.current) return;
    handleExecuteSubmit(true);
  }, [handleExecuteSubmit, isSubmitted]);

  const handleRetakeExam = () => {
    isSubmittingRef.current = false;
    setIsSubmitted(false);
    setSubmissionResult(null);
    setCurrentQuestionIndex(0);
    loadQuiz();
  };

  const handleBackToCourse = () => {
    if (classroomId) {
      navigate(`/classrooms/${classroomId}`);
    } else if (quiz?.course_id) {
      navigate(`/classrooms/${quiz.course_id}`);
    } else {
      navigate("/classrooms");
    }
  };

  // 1. Loading State
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#ABD1C6] border-t-[#26332F]" />
        <p className="text-sm font-semibold text-[#6B7773]">
          กำลังโหลดข้อมูลแบบทดสอบ...
        </p>
      </div>
    );
  }

  // 2. Error State (โหลดแบบทดสอบไม่ได้ หรือเริ่มรอบการทำไม่สำเร็จ)
  if ((error && !quiz) || (startError && !isSubmitted)) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-800 border border-rose-200">
          <LuAlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-[#26332F]">
          เกิดข้อผิดพลาดในการเข้าสู่แบบทดสอบ
        </h2>
        <p className="text-sm text-[#6B7773]">{startError || error}</p>
        <button
          type="button"
          onClick={handleBackToCourse}
          className="inline-flex items-center gap-2 rounded-xl bg-[#26332F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#26332F]/90 transition cursor-pointer shadow-xs"
        >
          <LuArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>กลับสู่คอร์สเรียน</span>
        </button>
      </div>
    );
  }

  // 3. Submitted State (แสดงผลลัพธ์และเฉลยคำตอบ)
  if (isSubmitted && submissionResult) {
    const canRetake =
      !attemptBlocked &&
      (submissionResult.remaining_attempts === null ||
        submissionResult.remaining_attempts > 0);

    return (
      <div className="max-w-3xl mx-auto py-6 px-4 space-y-6">
        {/* กล่องแจ้งเตือนกรณีใช้สิทธิ์ครบ */}
        {attemptBlocked && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-900 flex items-start gap-3">
            <LuLock className="h-5 w-5 shrink-0 text-amber-800 mt-0.5" aria-hidden="true" />
            <div>
              <h4 className="text-sm font-bold">คุณใช้สิทธิ์ทำแบบทดสอบครบแล้ว</h4>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                ระบบได้จำกัดจำนวนครั้งที่ทำได้ คุณสามารถดูผลคะแนนล่าสุดและทบทวนเฉลยคำตอบได้ตามด้านล่างนี้
              </p>
            </div>
          </div>
        )}

        {/* บัตรผลคะแนน */}
        <ExamResultCard
          result={submissionResult}
          canRetake={canRetake}
          onRetake={handleRetakeExam}
          onBackToCourse={handleBackToCourse}
        />

        {/* ปุ่มเปิดดูประวัติการทำข้อสอบ (Attempt History) */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer shadow-2xs"
          >
            <LuHistory className="h-4 w-4 text-[#004643]" aria-hidden="true" />
            <span>{showHistory ? "ซ่อนประวัติการทำข้อสอบ" : "ดูประวัติการทำข้อสอบ (Attempt History)"}</span>
          </button>
        </div>

        {/* ตารางแสดงประวัติการทำข้อสอบ */}
        {showHistory && (
          <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5E9E7] pb-3">
              <div className="flex items-center gap-2">
                <LuHistory className="h-4 w-4 text-[#004643]" />
                <h4 className="text-sm font-bold text-[#26332F]">
                  ประวัติการทำแบบทดสอบของคุณ
                </h4>
              </div>
              <span className="text-xs text-[#6B7773]">
                ทำไปแล้ว {attemptHistory.length} ครั้ง
              </span>
            </div>

            {loadingHistory ? (
              <div className="py-6 text-center text-xs text-[#6B7773]">กำลังโหลดประวัติ...</div>
            ) : attemptHistory.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#6B7773]">ยังไม่มีประวัติการทำข้อสอบ</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E9E7] text-[#6B7773] font-bold">
                      <th className="pb-2">ครั้งที่</th>
                      <th className="pb-2">วันที่ / เวลา</th>
                      <th className="pb-2">คะแนน</th>
                      <th className="pb-2">ร้อยละ</th>
                      <th className="pb-2">สถานะ</th>
                      <th className="pb-2">เวลาที่ใช้</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E9E7]">
                    {attemptHistory.map((att, idx) => {
                      const mins = Math.floor((att.time_spent || 0) / 60);
                      const secs = (att.time_spent || 0) % 60;
                      const timeStr = mins > 0 ? `${mins} นาที ${secs} วิ` : `${secs} วิ`;
                      const isPass = att.is_passed ?? att.passed;

                      return (
                        <tr key={att.attempt_id || idx} className="hover:bg-[#FAFAFA]">
                          <td className="py-2.5 font-bold font-mono text-[#26332F]">
                            #{attemptHistory.length - idx}
                          </td>
                          <td className="py-2.5 text-[#6B7773]">
                            {att.submitted_at
                              ? new Date(att.submitted_at).toLocaleString("th-TH")
                              : "-"}
                          </td>
                          <td className="py-2.5 font-semibold text-[#26332F]">
                            {att.score} / {att.total_score}
                          </td>
                          <td className="py-2.5 font-bold font-mono text-[#26332F]">
                            {att.percentage}%
                          </td>
                          <td className="py-2.5">
                            {isPass ? (
                              <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                ผ่าน
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                ไม่ผ่าน
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-[#6B7773]">{timeStr}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ส่วนเฉลยและทบทวนคำตอบ */}
        <ExamReviewSection reviews={submissionResult.reviews || []} />
      </div>
    );
  }

  // 4. Examination Taking State
  const currentQ = questions[currentQuestionIndex];
  const isFirstQ = currentQuestionIndex === 0;
  const isLastQ = currentQuestionIndex === questions.length - 1;

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 space-y-6">
      {/* Header ของแบบทดสอบ พร้อมนาฬิกานับถอยหลัง */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="rounded-md bg-[#ABD1C6]/30 px-2 py-0.5 text-xs font-bold text-[#26332F]">
              แบบทดสอบ
            </span>
            {quiz?.course_title && (
              <span className="text-xs font-medium text-[#6B7773]">
                {quiz.course_title}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#26332F]">
            {quiz?.title}
          </h1>
          {quiz?.description && (
            <p className="text-xs text-[#6B7773] mt-1">{quiz.description}</p>
          )}
        </div>

        {/* ข้อมูลสถิติและ ExerciseTimer ที่เชื่อมกับ Backend started_at */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 text-xs font-semibold text-[#26332F]">
          {/* นาฬิกาจับเวลา ExerciseTimer */}
          <ExerciseTimer
            timeLimitMinutes={quiz?.condition?.time_limit_minutes || 0}
            startedAt={attempt?.started_at}
            onTimeUp={handleAutoSubmit}
            disabled={submitting || isSubmitted}
          />

          <div className="flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2">
            <LuBookOpen className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <span>
              ตอบแล้ว {answeredCount}/{questions.length} ข้อ
            </span>
          </div>

          {quiz?.condition?.max_attempts && (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2">
              <span>
                เหลือ {quiz.remaining_attempts ?? quiz.condition.max_attempts} ครั้ง
              </span>
            </div>
          )}
        </div>
      </div>

      {/* แถบตัวเลือกข้ามข้อคำถาม (Question Quick Grid Navigator) */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#6B7773]">
            ข้อคำถามทั้งหมด ({questions.length} ข้อ)
          </span>
          <span className="text-xs font-semibold text-[#26332F]">
            เกณฑ์ผ่าน: {quiz?.condition?.passing_score ?? 70}%
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {questions.map((q, idx) => {
            const answered = isQuestionAnswered(q);
            const isCurrent = idx === currentQuestionIndex;

            return (
              <button
                key={q.question_id || idx}
                type="button"
                onClick={() => setCurrentQuestionIndex(idx)}
                className={`flex h-9 w-9 items-center justify-center rounded-xl font-bold text-xs font-mono transition-all cursor-pointer ${
                  isCurrent
                    ? "bg-[#26332F] text-white shadow-xs ring-2 ring-[#ABD1C6]"
                    : answered
                    ? "bg-emerald-50 border border-emerald-300 text-emerald-800"
                    : "bg-[#FAFAFA] border border-[#E5E9E7] text-[#6B7773] hover:border-[#ABD1C6]"
                }`}
                title={`ข้อที่ ${idx + 1}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* ข้อผิดพลาดกรณีส่งคำตอบ */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 text-sm flex items-start gap-2.5">
          <LuAlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* ส่วนแสดงคำถามปัจจุบัน */}
      {currentQ && (
        <div className="transition-all duration-200 space-y-4">
          {/* วิดีโอ / ตัวอย่างโค้ดประกอบคำถาม (Phase 2 ข้อ 10–11) */}
          <QuestionMedia question={currentQ} />

          {currentQ.question_type === "short_answer" && (
            <ShortAnswerQuestion
              question={currentQ}
              questionIndex={currentQuestionIndex}
              value={answers[currentQ.question_id]?.text_answer || ""}
              onChange={(text) =>
                setAnswers((prev) => ({
                  ...prev,
                  [currentQ.question_id]: { text_answer: text },
                }))
              }
            />
          )}

          {["multiple_choice", "true_false", "image_choice"].includes(
            currentQ.question_type
          ) && (
            <MultipleChoiceQuestion
              question={currentQ}
              questionIndex={currentQuestionIndex}
              selectedOptionId={answers[currentQ.question_id]?.option_id}
              onSelectOption={(optId) =>
                handleSelectMultipleChoice(currentQ.question_id, optId)
              }
            />
          )}

          {currentQ.question_type === "matching" && (
            <MatchingQuestion
              question={currentQ}
              questionIndex={currentQuestionIndex}
              currentMatches={answers[currentQ.question_id]?.matches || {}}
              onUpdateMatches={(matchesDict) =>
                handleUpdateMatches(currentQ.question_id, matchesDict)
              }
            />
          )}

          {currentQ.question_type === "ordering" && (
            <OrderingQuestion
              question={currentQ}
              questionIndex={currentQuestionIndex}
              currentOrderedIds={
                answers[currentQ.question_id]?.ordered_option_ids || []
              }
              onUpdateOrder={(newIds) =>
                handleUpdateOrder(currentQ.question_id, newIds)
              }
            />
          )}

          {currentQ.question_type === "scenario" && (
            <ScenarioQuestion
              question={currentQ}
              questionIndex={currentQuestionIndex}
              selectedOptionId={answers[currentQ.question_id]?.option_id}
              onSelectOption={(optId) =>
                handleSelectMultipleChoice(currentQ.question_id, optId)
              }
            />
          )}

          {currentQ.question_type === "simulation" && (
            <SimulationQuestion
              question={currentQ}
              questionIndex={currentQuestionIndex}
              currentAnswer={answers[currentQ.question_id] || {}}
              onUpdateAnswer={(newAns) =>
                setAnswers((prev) => ({
                  ...prev,
                  [currentQ.question_id]: newAns,
                }))
              }
            />
          )}

          {currentQ.question_type === "architecture_builder" && (
            <ArchitectureBuilderQuestion
              question={currentQ}
              questionIndex={currentQuestionIndex}
              currentAnswer={answers[currentQ.question_id] || {}}
              onUpdateAnswer={(newAns) =>
                setAnswers((prev) => ({
                  ...prev,
                  [currentQ.question_id]: newAns,
                }))
              }
            />
          )}
        </div>
      )}

      {/* แถบนำทางด้านล่าง (Previous, Next, Submit) */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-4 shadow-xs flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={isFirstQ}
          onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
            isFirstQ
              ? "opacity-40 border-gray-200 text-gray-400 cursor-not-allowed"
              : "border-[#E5E9E7] bg-[#FAFAFA] text-[#26332F] hover:bg-[#E5E9E7]"
          }`}
        >
          <LuChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>ข้อก่อนหน้า</span>
        </button>

        <div className="flex items-center gap-3">
          {!isLastQ ? (
            <button
              type="button"
              onClick={() =>
                setCurrentQuestionIndex((prev) =>
                  Math.min(questions.length - 1, prev + 1)
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#26332F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#26332F]/90 transition cursor-pointer shadow-xs"
            >
              <span>ข้อถัดไป</span>
              <LuChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handlePreSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-900 transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              <LuSend className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? "กำลังส่งคำตอบ..." : "ส่งคำตอบแบบทดสอบ"}</span>
            </button>
          )}
        </div>
      </div>

      {/* ยืนยันการส่งคำตอบ Modal */}
      <ConfirmDialog
        isOpen={showConfirmSubmit}
        onClose={() => setShowConfirmSubmit(false)}
        onConfirm={() => handleExecuteSubmit(false)}
        title="ยืนยันการส่งคำตอบแบบทดสอบ"
        message={
          !allAnswered
            ? `คุณตอบคำถามไปแล้ว ${answeredCount} จากทั้งหมด ${questions.length} ข้อ ยังมีคำถามที่ยังไม่ได้ตอบ ต้องการยืนยันส่งข้อสอบทันทีหรือไม่?`
            : `คุณตอบคำถามครบทั้ง ${questions.length} ข้อแล้ว ต้องการยืนยันเพื่อส่งตรวจคำตอบทันทีหรือไม่?`
        }
        confirmText="ยืนยันส่งคำตอบ"
        cancelText="ตรวจสอบคำตอบอีกครั้ง"
        isDestructive={false}
      />
    </div>
  );
}

export default TakeExam;
