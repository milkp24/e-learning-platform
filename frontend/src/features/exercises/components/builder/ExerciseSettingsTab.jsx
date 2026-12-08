import React from "react";

/**
 * ExerciseSettingsTab Component
 * Presentational and controlled form for exercise settings metadata
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExerciseSettingsTab({
  title,
  setTitle,
  lessonId,
  setLessonId,
  exerciseType,
  setExerciseType,
  mode = "assessment",
  setMode,
  totalScore,
  setTotalScore,
  xpReward,
  setXpReward,
  timeLimit,
  setTimeLimit,
  maxAttempts,
  setMaxAttempts,
  status,
  setStatus,
  instructions,
  setInstructions,
  lessonsList = [],
}) {
  return (
    <div className="rounded-3xl border border-[#E5E9E7] bg-white p-6 shadow-xs space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Title */}
        <div className="md:col-span-2 space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            ชื่อแบบฝึกหัด (Title) <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="เช่น แบบฝึกหัดการสร้างฟังก์ชันและทดสอบเซนเซอร์"
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none focus:ring-2 focus:ring-[#ABD1C6]/30"
          />
        </div>

        {/* Lesson Picker / Input */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            บทเรียนที่เกี่ยวข้อง (Lesson) <span className="text-rose-600">*</span>
          </label>
          {lessonsList.length > 0 ? (
            <select
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
            >
              <option value="">-- เลือกบทเรียน --</option>
              {lessonsList.map((l) => (
                <option key={l.lesson_id} value={l.lesson_id}>
                  {l.title}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              placeholder="ระบุ Lesson UUID..."
              className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none font-mono"
            />
          )}
        </div>

        {/* Exercise Type */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            ประเภทแบบฝึกหัด (Type)
          </label>
          <select
            value={exerciseType}
            onChange={(e) => setExerciseType(e.target.value)}
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          >
            <option value="practice">Practice (แบบฝึกปฏิบัติทั่วไป)</option>
            <option value="project">Project (โครงงาน / ชิ้นงาน)</option>
            <option value="challenge">Challenge (โจทย์ท้าทาย)</option>
            <option value="lab">Lab (ห้องทดลองเสมือน)</option>
          </select>
        </div>

        {/* Mode: Assessment / Practice */}
        <div className="space-y-1.5">
          <label htmlFor="exercise-mode" className="text-xs font-bold text-[#26332F]">
            โหมดการทำ (Mode)
          </label>
          <select
            id="exercise-mode"
            value={mode}
            onChange={(e) => setMode && setMode(e.target.value)}
            aria-describedby="exercise-mode-help"
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          >
            <option value="assessment">Assessment (ประเมินผล: ส่งคำตอบแล้วจึงเห็นผล)</option>
            <option value="practice">Practice (ฝึกหัด: ตรวจคำตอบระหว่างทำได้)</option>
          </select>
          <p id="exercise-mode-help" className="text-[11px] text-[#6B7773] leading-relaxed">
            {mode === "practice"
              ? "ผู้เรียนกดตรวจคำตอบกิจกรรมเติมโค้ดและดูคำใบ้ระหว่างทำได้ (บอกแค่ผ่าน/ไม่ผ่าน ไม่บอกเฉลย)"
              : "ไม่มีปุ่มตรวจคำตอบและคำใบ้ระหว่างทำ คะแนน เฉลย และคำอธิบายแสดงหลังผู้เรียนส่งคำตอบประเมินผลเท่านั้น"}
          </p>
        </div>

        {/* Total Score */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            คะแนนเต็ม (Total Score)
          </label>
          <input
            type="number"
            min="1"
            value={totalScore}
            onChange={(e) => setTotalScore(Number(e.target.value))}
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm font-mono text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          />
        </div>

        {/* XP Reward */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            รางวัลค่าประสบการณ์ (XP Reward)
          </label>
          <input
            type="number"
            min="0"
            value={xpReward}
            onChange={(e) => setXpReward(Number(e.target.value))}
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm font-mono text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          />
        </div>

        {/* Time Limit */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            เวลาที่กำหนด (นาที - ระบุ 0 หากไม่จำกัดเวลา)
          </label>
          <input
            type="number"
            min="0"
            value={timeLimit}
            onChange={(e) => setTimeLimit(Number(e.target.value))}
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm font-mono text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          />
        </div>

        {/* Max Attempts */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            จำนวนครั้งสูงสุดที่อนุญาต (ว่างไว้หากไม่จำกัด)
          </label>
          <input
            type="number"
            min="1"
            value={maxAttempts}
            onChange={(e) => setMaxAttempts(e.target.value)}
            placeholder="เว้นว่างไว้เพื่อไม่จำกัดจำนวนครั้ง"
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm font-mono text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          />
        </div>

        {/* Status */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            สถานะการเผยแพร่ (Status)
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-xl border border-[#E5E9E7] bg-white px-4 py-2.5 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          >
            <option value="published">Published (เผยแพร่ให้นักเรียนทำได้)</option>
            <option value="draft">Draft (ฉบับร่าง ซ่อนจากนักเรียน)</option>
            <option value="archived">Archived (เก็บถาวร)</option>
          </select>
        </div>

        {/* Instructions */}
        <div className="md:col-span-2 space-y-1.5">
          <label className="text-xs font-bold text-[#26332F]">
            คำชี้แจงและแนวทางการทำแบบฝึกหัด (Instructions)
          </label>
          <textarea
            rows={4}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="อธิบายขั้นตอนและสิ่งที่นักเรียนต้องปฏิบัติ..."
            className="w-full rounded-xl border border-[#E5E9E7] bg-white p-3 text-xs sm:text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

export default ExerciseSettingsTab;
