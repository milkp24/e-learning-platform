import React from "react";
import {
  LuCircleCheck as LuCheckCircle2,
  LuTriangleAlert as LuAlertTriangle,
} from "react-icons/lu";

/**
 * ExerciseScoreCallout Component
 * Presentational callout showing score calibration and match/mismatch status
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExerciseScoreCallout({
  isScoreMatched,
  activityScoresSum,
  checklistScoresSum,
  computedTotalScore,
  totalScore,
}) {
  return (
    <div
      className={`rounded-2xl border p-4 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
        isScoreMatched
          ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
          : "border-amber-200 bg-amber-50/70 text-amber-900"
      }`}
    >
      <div className="flex items-center gap-2.5">
        {isScoreMatched ? (
          <LuCheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
        ) : (
          <LuAlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
        )}
        <div>
          <span className="font-bold">
            {isScoreMatched
              ? "ความสอดคล้องของคะแนนถูกต้องสมบูรณ์"
              : "คำเตือน: คะแนนรวมไม่ตรงกับคะแนนเต็มของแบบฝึกหัด"}
          </span>
          <p className="text-xs opacity-85">
            คะแนนกิจกรรม ({activityScoresSum}) + เช็กลิสต์ ({checklistScoresSum}) = {computedTotalScore} / คะแนนเต็ม {totalScore} คะแนน
          </p>
        </div>
      </div>

      <div className="shrink-0 font-mono text-xs font-bold px-3 py-1 rounded-xl bg-white/80 border border-current">
        ผลต่าง: {computedTotalScore - Number(totalScore)} คะแนน
      </div>
    </div>
  );
}

export default ExerciseScoreCallout;
