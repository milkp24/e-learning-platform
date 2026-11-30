import { useState, useEffect, useRef } from "react";
import { LuClock } from "react-icons/lu";
import { LuTriangleAlert as LuAlertTriangle } from "react-icons/lu";

/**
 * ExerciseTimer Component
 * นาฬิกาจับเวลานับถอยหลังสำหรับแบบฝึกหัด (UX Only)
 * กฎเหล็ก:
 * - Backend = Source of Truth
 * - Frontend = Display / UX เท่านั้น
 * - เมื่อหมดเวลา จะ Disable การทำและเรียก onTimeUp() เพื่อส่งคำตอบประเมินผลอัตโนมัติ
 * - หาก timeLimitMinutes = 0 หรือ null ให้แสดง "ไม่จำกัดเวลา"
 */
function ExerciseTimer({
  timeLimitMinutes = 0,
  startedAt = null,
  onTimeUp,
  disabled = false,
}) {
  const [secondsRemaining, setSecondsRemaining] = useState(null);
  const [isWarning, setIsWarning] = useState(false);
  const hasTriggeredRef = useRef(false);

  useEffect(() => {
    if (!timeLimitMinutes || timeLimitMinutes <= 0 || !startedAt) {
      setSecondsRemaining(null);
      return;
    }

    const startTime = new Date(startedAt).getTime();
    const durationMs = timeLimitMinutes * 60 * 1000;
    const targetEndTime = startTime + durationMs;

    const updateTimer = () => {
      const now = Date.now();
      const diffSeconds = Math.max(0, Math.floor((targetEndTime - now) / 1000));

      setSecondsRemaining(diffSeconds);
      setIsWarning(diffSeconds <= 60 && diffSeconds > 0);

      if (diffSeconds <= 0 && !hasTriggeredRef.current) {
        hasTriggeredRef.current = true;
        if (onTimeUp && !disabled) {
          onTimeUp();
        }
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [timeLimitMinutes, startedAt, onTimeUp, disabled]);

  // กรณีไม่จำกัดเวลา
  if (!timeLimitMinutes || timeLimitMinutes <= 0) {
    return (
      <div className="flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#6B7773] shadow-2xs">
        <LuClock className="h-4 w-4 text-[#004643]" aria-hidden="true" />
        <span>ไม่จำกัดเวลา</span>
      </div>
    );
  }

  if (secondsRemaining === null) {
    return null;
  }

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return (
    <div
      className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition shadow-2xs ${
        secondsRemaining === 0
          ? "border-rose-200 bg-rose-50 text-rose-700"
          : isWarning
          ? "border-amber-200 bg-amber-50 text-amber-800 animate-pulse"
          : "border-[#E5E9E7] bg-white text-[#26332F]"
      }`}
    >
      {secondsRemaining === 0 || isWarning ? (
        <LuAlertTriangle className="h-4 w-4" aria-hidden="true" />
      ) : (
        <LuClock className="h-4 w-4 text-[#004643]" aria-hidden="true" />
      )}
      <span className="font-mono text-sm">{formattedTime}</span>
      {secondsRemaining === 0 && <span className="ml-1 font-sans text-xs">(หมดเวลา)</span>}
    </div>
  );
}

export default ExerciseTimer;
