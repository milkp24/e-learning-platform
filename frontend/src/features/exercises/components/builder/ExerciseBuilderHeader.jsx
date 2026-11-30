import React from "react";
import { LuArrowLeft, LuSave } from "react-icons/lu";

/**
 * ExerciseBuilderHeader Component
 * Presentational header component for ExerciseBuilder
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExerciseBuilderHeader({ isEditMode, saving, onSave, onCancel }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E9E7] pb-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E9E7] bg-white text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
        >
          <LuArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#26332F]">
            {isEditMode ? "แก้ไขแบบฝึกหัดเชิงโต้ตอบ" : "สร้างแบบฝึกหัดใหม่"}
          </h1>
          <p className="text-xs text-[#6B7773]">
            กำหนดค่าเนื้อหา, กิจกรรม (Fill Code, Debug Code, Mission) และ Checklist
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#ABD1C6] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#26332F] hover:bg-[#9cc4b9] transition cursor-pointer shadow-xs disabled:opacity-60"
        >
          <LuSave className="h-4 w-4" />
          <span>{saving ? "กำลังบันทึก..." : "บันทึกแบบฝึกหัด"}</span>
        </button>
      </div>
    </div>
  );
}

export default ExerciseBuilderHeader;
