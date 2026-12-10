import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  LuBookOpen,
  LuClock,
  LuAward,
  LuCheck,
  LuSend,
  LuArrowLeft,
  LuRotateCcw,
  LuLayers,
  LuSparkles,
  LuInfo,
  LuCircleAlert as LuAlertCircle,
} from "react-icons/lu";
import { LuTriangleAlert as LuAlertTriangle } from "react-icons/lu";
import exerciseService from "../../../features/exercises/services/exerciseService";
import ContentSection from "../../../features/exercises/components/ContentSection";
import FillCodeActivity from "../../../features/exercises/components/FillCodeActivity";
import DebugCodeActivity from "../../../features/exercises/components/DebugCodeActivity";
import MissionActivity from "../../../features/exercises/components/MissionActivity";
import MatchOrderActivity from "../../../features/exercises/components/MatchOrderActivity";
import ChecklistSection from "../../../features/exercises/components/ChecklistSection";
import ExerciseAttemptHistory, {
  attemptToResult,
  finishedAttempts,
} from "../../../features/exercises/components/ExerciseAttemptHistory";
import ExerciseTimer from "../../../features/exercises/components/ExerciseTimer";
import ExerciseResultCard from "../../../features/exercises/components/ExerciseResultCard";
import ConfirmDialog from "../../../components/common/ConfirmDialog";

/**
 * TakeExercise Page Component (PHASE 2.3)
 * หน้าจอการทำแบบฝึกหัดเชิงโต้ตอบสำหรับผู้เรียน (Interactive Exercise Workspace)
 * Flow: Lesson -> Exercise Detail -> Start Exercise -> Content -> Activities -> Checklist -> Submit -> Result
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function TakeExercise() {
  const { exerciseId, classroomId } = useParams();
  const navigate = useNavigate();

  // State ข้อมูลแบบฝึกหัด
  const [exercise, setExercise] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [hasStarted, setHasStarted] = useState(false);

  // State คำตอบของผู้เรียน
  // answers: { [activity_id]: value }
  const [answers, setAnswers] = useState({});
  // checkedChecklists: Array of checklist id strings
  const [checkedChecklists, setCheckedChecklists] = useState([]);
  // ผลการกด "ตรวจคำตอบ" ของกิจกรรม Fill Code: { [activity_id]: { is_correct, answer } }
  const [checkResults, setCheckResults] = useState({});
  const [checkingId, setCheckingId] = useState(null);
  const [checkErrors, setCheckErrors] = useState({});
  // คำตอบล่าสุด (ใช้เทียบตอนผลตรวจกลับมา ว่ายังเป็นคำตอบเดียวกับที่ส่งไปตรวจหรือไม่)
  const answersRef = useRef({});
  answersRef.current = answers;
  // กันส่งซ้ำ: state submitting อัปเดตไม่ทันเมื่อกดรัว ๆ หรือหมดเวลาส่งอัตโนมัติพร้อมกดเอง
  const submittingRef = useRef(false);
  // ประวัติการทำของผู้เรียน (หน้าผล) และครั้งที่เลือกดูคำตอบ (null = ครั้งล่าสุด)
  const [historyAttempts, setHistoryAttempts] = useState([]);
  const [reviewAttempt, setReviewAttempt] = useState(null);
  // โหมดฝึกหัดเท่านั้นที่ตรวจคำตอบ/ดูคำใบ้ระหว่างทำได้ ไม่ระบุโหมด = ประเมินผล (Backend ใช้กติกาเดียวกัน)
  const isPractice = exercise?.mode === "practice";

  // State ผลการส่งและสิทธิ์
  const [result, setResult] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [remainingAttempts, setRemainingAttempts] = useState(null);
  const [isAttemptBlocked, setIsAttemptBlocked] = useState(false);

  // State UI
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  // โหลดข้อมูลแบบฝึกหัดจาก Backend API จริง
  const loadExerciseData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. ดึงรายละเอียดแบบฝึกหัด (Sanitized สำหรับนักเรียน)
      const data = await exerciseService.getExercise(exerciseId);
      const ex = data.exercise || data;
      setExercise(ex);

      // คำนวณ Remaining Attempts
      if (ex.max_attempts !== null && ex.max_attempts !== undefined) {
        const remaining = ex.remaining_attempts !== undefined
          ? ex.remaining_attempts
          : Math.max(0, ex.max_attempts - (ex.attempts_count || 0));
        setRemainingAttempts(remaining);

        if (ex.can_attempt === false || remaining <= 0) {
          setIsAttemptBlocked(true);
          // ดึงผลล่าสุดมาแสดงผล
          try {
            const latestRes = await exerciseService.getResult(exerciseId);
            setResult(latestRes.result || latestRes);
            setIsSubmitted(true);
          } catch {
            // ยังไม่มีประวัติส่ง
          }
          setLoading(false);
          return;
        }
      }

      // ดึงประวัติว่ามี Active Attempt ค้างอยู่หรือไม่
      try {
        const attHistory = await exerciseService.getAttempts(exerciseId);
        const activeAtt = (attHistory.attempts || []).find(
          (a) => a.status === "in_progress"
        );
        if (activeAtt) {
          setAttempt(activeAtt);
          setHasStarted(true);

          // Restore answers if any
          const savedAnswers = activeAtt.answers_data?.activities || {};
          const savedChecklists = activeAtt.answers_data?.checklists || [];
          setAnswers(savedAnswers);
          setCheckedChecklists(savedChecklists);
        }
      } catch {
        // เงียบไว้หากดึง attempts ไม่ได้
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        "ไม่สามารถโหลดข้อมูลแบบฝึกหัดได้ หรือคุณไม่มีสิทธิ์เข้าถึง";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [exerciseId]);

  useEffect(() => {
    loadExerciseData();
  }, [loadExerciseData]);

  // หน้าผล: โหลดประวัติทุกครั้งที่ส่ง (ของผู้ใช้คนนี้เท่านั้น)
  useEffect(() => {
    if (!isSubmitted || !result) return undefined;
    let cancelled = false;
    exerciseService
      .getAttempts(exerciseId)
      .then((data) => {
        if (!cancelled) setHistoryAttempts(data.attempts || []);
      })
      .catch(() => {
        if (!cancelled) setHistoryAttempts([]);
      });
    setReviewAttempt(null);
    return () => {
      cancelled = true;
    };
  }, [isSubmitted, result, exerciseId]);

  // เริ่มทำแบบฝึกหัด (กดปุ่มเริ่มทำ)
  const handleStartExercise = async () => {
    setLoading(true);
    setError(null);
    try {
      const startRes = await exerciseService.startAttempt(exerciseId);
      const newAttempt = startRes.attempt || startRes;
      setAttempt(newAttempt);
      setHasStarted(true);

      // เริ่มต้น Initial answers สำหรับ debug code
      const initialAnswers = {};
      (exercise?.activities_data || []).forEach((act) => {
        if (act.type === "debug_code" && act.initial_code) {
          initialAnswers[act.id] = act.initial_code;
        }
        // เรียงลำดับ: เริ่มจากลำดับที่ระบบสลับมาให้ ถ้าผู้เรียนไม่ขยับก็ยังส่งคำตอบได้
        if (act.type === "ordering") {
          initialAnswers[act.id] = act.shuffled_items || [];
        }
      });
      setAnswers(initialAnswers);
    } catch (err) {
      const msg =
        err.response?.data?.message || "ไม่สามารถเริ่มทำแบบฝึกหัดได้";
      setError(msg);
      if (err.response?.status === 400 && msg.includes("สิทธิ์ทำครบ")) {
        setIsAttemptBlocked(true);
      }
    } finally {
      setLoading(false);
    }
  };

  // จัดการการเปลี่ยนคำตอบของ Activity
  const handleAnswerChange = (activityId, value) => {
    setAnswers((prev) => ({
      ...prev,
      [activityId]: value,
    }));
    // แก้คำตอบแล้ว ผลตรวจเดิมไม่ตรงกับคำตอบใหม่ จึงซ่อนไว้จนกว่าจะกดตรวจอีกครั้ง
    setCheckResults((prev) => {
      if (!prev[activityId]) return prev;
      const next = { ...prev };
      delete next[activityId];
      return next;
    });
    setCheckErrors((prev) => (prev[activityId] ? { ...prev, [activityId]: null } : prev));
  };

  // ตรวจคำตอบ Fill Code ทีละข้อ (Backend ตรวจกับเฉลยจริงและบันทึกคำตอบลงเซสชัน) แสดงผลทันทีไม่โหลดหน้าใหม่
  const handleCheckAnswer = async (activityId) => {
    if (!isPractice) return; // โหมดประเมินผลไม่มีการตรวจคำตอบก่อนส่ง
    const value = answers[activityId];
    if (!value || !String(value).trim()) {
      setCheckErrors((prev) => ({ ...prev, [activityId]: "กรุณากรอกคำตอบก่อนกดตรวจคำตอบ" }));
      return;
    }
    setCheckingId(activityId);
    setCheckErrors((prev) => ({ ...prev, [activityId]: null }));
    try {
      const res = await exerciseService.checkActivityAnswer(exerciseId, activityId, value);
      // ถ้าผู้เรียนแก้คำตอบระหว่างรอผล ผลนี้เป็นของคำตอบเก่า จึงไม่แสดง (กันเข้าใจผิดว่าเป็นผลของคำตอบใหม่)
      if (String(answersRef.current[activityId] ?? "") !== String(value)) return;
      setCheckResults((prev) => ({ ...prev, [activityId]: { is_correct: Boolean(res.is_correct), answer: res.answer } }));
    } catch (err) {
      setCheckErrors((prev) => ({
        ...prev,
        [activityId]: err.response?.data?.message || "ตรวจคำตอบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
      }));
    } finally {
      setCheckingId(null);
    }
  };

  // จัดการการ Check/Uncheck ของ Checklist
  const handleChecklistToggle = (checklistId) => {
    setCheckedChecklists((prev) => {
      const idStr = String(checklistId);
      if (prev.includes(idStr)) {
        return prev.filter((id) => id !== idStr);
      } else {
        return [...prev, idStr];
      }
    });
  };

  // ส่งแบบฝึกหัดไปยัง Backend
  const handleSubmitAttempt = async () => {
    if (submittingRef.current || submitting || !attempt) return;
    submittingRef.current = true;
    setSubmitting(true);
    setShowConfirmSubmit(false);

    try {
      const payload = {
        attempt_id: attempt.attempt_id,
        answers: answers,
        checklists: checkedChecklists,
      };

      const submitRes = await exerciseService.submitAttempt(exerciseId, payload);
      const resData = submitRes.result || submitRes;
      setResult(resData);
      setIsSubmitted(true);

      // อัปเดต remaining attempts
      if (remainingAttempts !== null) {
        setRemainingAttempts((prev) => Math.max(0, (prev || 1) - 1));
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        "เกิดข้อผิดพลาดในการส่งแบบฝึกหัด กรุณาลองใหม่อีกครั้ง";
      setError(msg);
    } finally {
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  // ทำแบบฝึกหัดใหม่
  const handleRetake = () => {
    setIsSubmitted(false);
    setResult(null);
    setAttempt(null);
    setHasStarted(false);
    setAnswers({});
    setCheckedChecklists([]);
    setCheckResults({});
    setCheckErrors({});
    loadExerciseData();
  };

  // ย้อนกลับไปยังบทเรียนหรือหน้าก่อนหน้า
  // เดิมใช้ navigate(-1) เมื่อไม่มี classroomId ใน URL ซึ่งไม่ทำงานถ้าเปิดหน้าจากลิงก์ตรง/แท็บใหม่
  // ตอนนี้ใช้ course_id ที่ Backend ส่งมาด้วย แล้วพาไปหน้าบทเรียนโดยตรงเสมอ
  const handleBack = () => {
    const courseId = classroomId || exercise?.course_id;
    if (exercise?.lesson_id && courseId) {
      navigate(`/classrooms/${courseId}/lessons/${exercise.lesson_id}`);
    } else if (courseId) {
      navigate(`/classrooms/${courseId}`);
    } else if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate("/classrooms");
    }
  };

  // 1. Loading State
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#ABD1C6] border-t-[#26332F]" />
        <p className="text-xs sm:text-sm font-semibold text-[#6B7773]">
          กำลังโหลดข้อมูลแบบฝึกหัดเชิงโต้ตอบ...
        </p>
      </div>
    );
  }

  // 2. Error State
  if (error && !exercise) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-800 border border-rose-200">
          <LuAlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-[#26332F]">
          เกิดข้อผิดพลาดในการเข้าสู่แบบฝึกหัด
        </h2>
        <p className="text-xs sm:text-sm text-[#6B7773]">{error}</p>
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 rounded-xl bg-[#26332F] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#26332F]/90 transition cursor-pointer"
        >
          <LuArrowLeft className="h-4 w-4" />
          <span>ย้อนกลับ</span>
        </button>
      </div>
    );
  }

  // 3. Submitted State (แสดงผลลัพธ์พร้อมรีวิว)
  if (isSubmitted && result) {
    // ส่วนทบทวนแสดงครั้งที่เลือกจากประวัติ ถ้าไม่ได้เลือกใช้ครั้งล่าสุด
    const shown = reviewAttempt?.result || result;
    const reviewNo = reviewAttempt?.no || finishedAttempts(historyAttempts).length || null;
    const feedbackMap = shown.activity_feedback || shown.feedback_data?.activity_feedback || {};
    const checklistScoreMap = shown.checklist_scores || shown.feedback_data?.checklist_scores || {};
    // คำตอบที่แสดงในหน้าทบทวน: ใช้คำตอบที่ Backend บันทึกไว้ (answers_data) เป็นหลัก
    // เพราะกรณีทำครบจำนวนครั้ง/เปิดหน้าใหม่ ระบบโหลดผลจากเซิร์ฟเวอร์และ state คำตอบในหน้าว่าง
    const reviewAnswers = shown.answers_data?.activities || (reviewAttempt ? {} : answers);
    const reviewChecked = shown.answers_data?.checklists || (reviewAttempt ? [] : checkedChecklists);

    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <ExerciseResultCard
          result={result}
          exercise={exercise}
          remainingAttempts={remainingAttempts}
          onRetake={handleRetake}
          onBack={handleBack}
        />

        <ExerciseAttemptHistory
          attempts={historyAttempts}
          totalScore={exercise?.total_score || 100}
          maxAttempts={exercise?.max_attempts}
          selectedId={reviewAttempt?.attempt_id || result.attempt_id}
          onSelect={(att) => {
            const isLatest = String(att.attempt_id) === String(result.attempt_id);
            setReviewAttempt(
              isLatest
                ? null
                : { attempt_id: att.attempt_id, no: att.no, result: attemptToResult(att, exercise?.total_score || 100) }
            );
          }}
        />

        {/* Reviewing Activities Section with Explanation */}
        <div className="rounded-3xl border border-[#E5E9E7] bg-white p-6 shadow-sm space-y-5">
          <div className="border-b border-[#E5E9E7] pb-3">
            <h3 className="text-base font-bold text-[#26332F]">
              ทบทวนผลการทำแบบฝึกหัดและคำอธิบายเฉลย
              {reviewNo ? <span className="ml-1 text-[#004643]">(ครั้งที่ {reviewNo})</span> : null}
            </h3>
            {reviewAttempt && (
              <p className="text-xs font-semibold text-[#004643]">
                คะแนนครั้งนี้ {Number(shown.score || 0)} / {shown.total_score} ·{" "}
                <button type="button" onClick={() => setReviewAttempt(null)} className="underline cursor-pointer">
                  กลับไปดูครั้งล่าสุด
                </button>
              </p>
            )}
            <p className="text-xs text-[#6B7773]">
              ผลการประเมินจากระบบ พร้อมคำชี้แจงเพื่อเสริมความเข้าใจ
            </p>
          </div>

          <div className="space-y-4">
            {(exercise?.activities_data || []).map((act) => {
              const actFeedback = feedbackMap[act.id] || null;
              const reviewKey = `${reviewAttempt?.attempt_id || "latest"}-${act.id}`;
              if (act.type === "fill_code") {
                return (
                  <FillCodeActivity
                    key={reviewKey}
                    activity={act}
                    value={reviewAnswers[act.id]}
                    disabled={true}
                    feedback={actFeedback}
                  />
                );
              }
              if (act.type === "debug_code") {
                return (
                  <DebugCodeActivity
                    key={reviewKey}
                    activity={act}
                    value={reviewAnswers[act.id]}
                    disabled={true}
                    feedback={actFeedback}
                  />
                );
              }
              if (act.type === "mission") {
                return (
                  <MissionActivity
                    key={reviewKey}
                    activity={act}
                    value={reviewAnswers[act.id]}
                    disabled={true}
                    feedback={actFeedback}
                  />
                );
              }
              if (act.type === "matching" || act.type === "ordering") {
                return (
                  <MatchOrderActivity
                    key={reviewKey}
                    activity={act}
                    value={reviewAnswers[act.id]}
                    disabled={true}
                    feedback={actFeedback}
                  />
                );
              }
              return null;
            })}

            {/* Checklist Review */}
            {(exercise?.checklists_data || []).length > 0 && (
              <ChecklistSection
                checklists={exercise.checklists_data}
                checkedIds={reviewChecked}
                disabled={true}
                feedbackScores={checklistScoreMap}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // 4. Pre-start Overview (ก่อนกดเริ่มทำแบบฝึกหัด)
  if (!hasStarted) {
    const totalScore = exercise?.total_score || 100;
    const xpReward = exercise?.xp_reward || 0;
    const timeLimit = exercise?.time_limit || 0;
    const maxAttempts = exercise?.max_attempts;

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7773] hover:text-[#26332F] transition cursor-pointer"
          >
            <LuArrowLeft className="h-4 w-4" />
            <span>กลับสู่บทเรียน</span>
          </button>
        </div>

        {/* Overview Card */}
        <div className="rounded-3xl border border-[#E5E9E7] bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#ABD1C6]/30 px-3 py-1 text-xs font-bold text-[#004643]">
                Interactive Exercise
              </span>
              <span className="rounded-full border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-1 text-xs font-bold text-[#6B7773]">
                เกณฑ์ผ่าน 50%
              </span>
              <ModeBadge isPractice={isPractice} />
            </div>
            <p className="text-xs text-[#6B7773]">
              {isPractice
                ? "โหมดฝึกหัด: ตรวจคำตอบกิจกรรมเติมโค้ดระหว่างทำได้ ส่วนคะแนน เฉลย และคำอธิบายจะแสดงหลังส่งคำตอบประเมินผล"
                : "โหมดประเมินผล: ไม่มีการตรวจคำตอบระหว่างทำ คะแนน เฉลย และคำอธิบายจะแสดงหลังส่งคำตอบประเมินผลเท่านั้น"}
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-[#26332F]">
              {exercise?.title}
            </h1>
            {exercise?.instructions && (
              <p className="text-xs sm:text-sm text-[#6B7773] leading-relaxed pt-1">
                {exercise.instructions}
              </p>
            )}
          </div>

          {/* Key Information Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-center">
              <span className="text-[11px] font-bold text-[#6B7773]">คะแนนเต็ม</span>
              <div className="mt-1 font-mono text-lg font-black text-[#26332F]">
                {totalScore}
              </div>
              <span className="text-[10px] text-[#6B7773]">คะแนน</span>
            </div>

            <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-center">
              <span className="text-[11px] font-bold text-[#6B7773]">รางวัล XP</span>
              <div className="mt-1 font-mono text-lg font-black text-amber-800 flex items-center justify-center gap-1">
                <LuAward className="h-4 w-4" />
                <span>+{xpReward}</span>
              </div>
              <span className="text-[10px] text-[#6B7773]">ได้ครั้งแรกครั้งเดียว</span>
            </div>

            <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-center">
              <span className="text-[11px] font-bold text-[#6B7773]">เวลาทำ</span>
              <div className="mt-1 font-mono text-lg font-bold text-[#26332F] flex items-center justify-center gap-1">
                <LuClock className="h-4 w-4 text-[#004643]" />
                <span>{timeLimit > 0 ? `${timeLimit} นาที` : "ไม่จำกัด"}</span>
              </div>
              <span className="text-[10px] text-[#6B7773]">จับเวลาโดยระบบ</span>
            </div>

            <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-center">
              <span className="text-[11px] font-bold text-[#6B7773]">โควตาทำ</span>
              <div className="mt-1 font-mono text-lg font-bold text-[#26332F]">
                {maxAttempts === null || maxAttempts === undefined
                  ? "ไม่จำกัด"
                  : remainingAttempts !== null
                  ? `${remainingAttempts} ครั้ง`
                  : `${maxAttempts} ครั้ง`}
              </div>
              <span className="text-[10px] text-[#6B7773]">จำนวนที่เหลือ</span>
            </div>
          </div>

          {/* Component Summary */}
          <div className="rounded-2xl border border-[#E5E9E7]/60 bg-[#FAFAFA] p-4 text-xs space-y-2">
            <h4 className="font-bold text-[#26332F] flex items-center gap-2">
              <LuLayers className="h-4 w-4 text-[#004643]" />
              <span>องค์ประกอบในแบบฝึกหัดนี้:</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[#6B7773]">
              <div>• เนื้อหา/คู่มือ: {(exercise?.contents_data || []).length} ส่วน</div>
              <div>• กิจกรรมปฏิบัติ: {(exercise?.activities_data || []).length} กิจกรรม</div>
              <div>• รายการตรวจสอบ: {(exercise?.checklists_data || []).length} ข้อ</div>
            </div>
          </div>

          {isAttemptBlocked ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 text-center space-y-2">
              <LuAlertCircle className="h-5 w-5 mx-auto" />
              <p className="font-bold">
                คุณได้ใช้สิทธิ์การทำแบบฝึกหัดนี้ครบตามโควตาที่กำหนดแล้ว
              </p>
            </div>
          ) : (
            <div className="pt-2">
              <button
                type="button"
                onClick={handleStartExercise}
                className="w-full rounded-2xl bg-[#ABD1C6] py-3.5 text-center text-sm font-bold text-[#26332F] hover:bg-[#9cc4b9] transition shadow-xs cursor-pointer active:scale-[0.99]"
              >
                เริ่มทำแบบฝึกหัดตอนนี้
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 5. Active Exercise Workspace (กำลังทำแบบฝึกหัด)
  const totalScore = exercise?.total_score || 100;
  const xpReward = exercise?.xp_reward || 0;
  const timeLimit = exercise?.time_limit || 0;
  const maxAttempts = exercise?.max_attempts;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 rounded-2xl border border-[#E5E9E7] bg-white/95 backdrop-blur-md p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Left: Title & Attempts */}
          <div className="min-w-0">
            <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#6B7773]">
              แบบฝึกหัดเชิงโต้ตอบ
              <ModeBadge isPractice={isPractice} />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#26332F] truncate">
              {exercise?.title}
            </h2>
          </div>

          {/* Right: Score, XP, Timer, Submit */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Score & XP badge */}
            <div className="hidden md:flex items-center gap-2 text-xs">
              <span className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-2.5 py-1.5 font-bold text-[#26332F]">
                เต็ม {totalScore} คะแนน
              </span>
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-bold text-amber-800 flex items-center gap-1">
                <LuAward className="h-3.5 w-3.5" />
                +{xpReward} XP
              </span>
            </div>

            {/* Attempts Display */}
            <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs font-semibold text-[#6B7773]">
              {maxAttempts === null || maxAttempts === undefined
                ? "โควตา: ไม่จำกัด"
                : `โควตา: ${remainingAttempts !== null ? remainingAttempts : maxAttempts} ครั้ง`}
            </div>

            {/* Timer */}
            <ExerciseTimer
              timeLimitMinutes={timeLimit}
              startedAt={attempt?.started_at}
              onTimeUp={handleSubmitAttempt}
              disabled={submitting}
            />

            {/* Submit Button */}
            <button
              type="button"
              onClick={() => setShowConfirmSubmit(true)}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ABD1C6] px-4 py-2 text-xs sm:text-sm font-bold text-[#26332F] hover:bg-[#9cc4b9] transition cursor-pointer shadow-2xs disabled:opacity-60"
            >
              <LuSend className="h-3.5 w-3.5" />
              <span>{submitting ? "กำลังส่ง..." : "ส่งคำตอบประเมินผล"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content & Activities */}
      <main className="space-y-6">
        {/* 1. Content Section */}
        {exercise?.contents_data && exercise.contents_data.length > 0 && (
          <ContentSection contents={exercise.contents_data} />
        )}

        {/* 2. Activities Section */}
        {exercise?.activities_data && exercise.activities_data.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E5E9E7] pb-2">
              <LuLayers className="h-5 w-5 text-[#004643]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[#26332F]">
                กิจกรรมเชิงโต้ตอบ (Interactive Activities)
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#ABD1C6]/30 text-[#004643]">
                {exercise.activities_data.length} กิจกรรม
              </span>
            </div>

            <div className="space-y-4">
              {exercise.activities_data.map((act) => {
                if (act.type === "fill_code") {
                  return (
                    <FillCodeActivity
                      key={act.id}
                      activity={act}
                      value={answers[act.id]}
                      onChange={handleAnswerChange}
                      disabled={submitting}
                      allowHint={isPractice}
                      // โหมดประเมินผล: ไม่ส่ง onCheck = ไม่มีปุ่มตรวจคำตอบและไม่มีกรอบผลตรวจ
                      onCheck={isPractice ? handleCheckAnswer : null}
                      checking={isPractice && checkingId === act.id}
                      checkResult={isPractice ? checkResults[act.id] || null : null}
                      checkError={isPractice ? checkErrors[act.id] || null : null}
                    />
                  );
                }
                if (act.type === "debug_code") {
                  return (
                    <DebugCodeActivity
                      key={act.id}
                      activity={act}
                      value={answers[act.id]}
                      onChange={handleAnswerChange}
                      disabled={submitting}
                      allowHint={isPractice}
                    />
                  );
                }
                if (act.type === "mission") {
                  return (
                    <MissionActivity
                      key={act.id}
                      activity={act}
                      value={answers[act.id]}
                      onChange={handleAnswerChange}
                      disabled={submitting}
                    />
                  );
                }
                if (act.type === "matching" || act.type === "ordering") {
                  return (
                    <MatchOrderActivity
                      key={act.id}
                      activity={act}
                      value={answers[act.id]}
                      onChange={handleAnswerChange}
                      disabled={submitting}
                    />
                  );
                }
                return null;
              })}
            </div>
          </section>
        )}

        {/* 3. Checklist Section */}
        {exercise?.checklists_data && exercise.checklists_data.length > 0 && (
          <ChecklistSection
            checklists={exercise.checklists_data}
            checkedIds={checkedChecklists}
            onToggle={handleChecklistToggle}
            disabled={submitting}
          />
        )}

        {/* Bottom Submit Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
          <div className="text-xs text-[#6B7773] text-center sm:text-left">
            {isPractice
              ? "ตรวจสอบคำตอบและรายการ Checklist ก่อนกดส่งคำตอบประเมินผล"
              : "ทบทวนคำตอบและรายการ Checklist ให้เรียบร้อย ผลคะแนน เฉลย และคำอธิบายจะแสดงหลังกดส่งคำตอบประเมินผล"}
          </div>
          <button
            type="button"
            onClick={() => setShowConfirmSubmit(true)}
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#ABD1C6] px-6 py-2.5 text-sm font-bold text-[#26332F] hover:bg-[#9cc4b9] transition cursor-pointer shadow-xs disabled:opacity-60"
          >
            <LuSend className="h-4 w-4" />
            <span>{submitting ? "กำลังส่งแบบฝึกหัด..." : "ส่งคำตอบประเมินผล"}</span>
          </button>
        </div>
      </main>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showConfirmSubmit}
        onClose={() => setShowConfirmSubmit(false)}
        onConfirm={handleSubmitAttempt}
        title="ยืนยันการส่งแบบฝึกหัด"
        message="คุณต้องการส่งแบบฝึกหัดเพื่อประเมินคะแนนทันทีหรือไม่? ระบบจะคำนวณคะแนนจากคำตอบล่าสุดของคุณ และส่งแล้วจะแก้ไขคำตอบในครั้งนี้ไม่ได้"
        confirmText="ยืนยันการส่ง"
        cancelText="กลับไปตรวจสอบ"
      />
    </div>
  );
}

// ป้ายบอกโหมดการทำแบบฝึกหัด
function ModeBadge({ isPractice }) {
  return isPractice ? (
    <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold normal-case tracking-normal text-sky-800">
      โหมดฝึกหัด
    </span>
  ) : (
    <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold normal-case tracking-normal text-violet-800">
      โหมดประเมินผล
    </span>
  );
}

export default TakeExercise;
