import React from "react";
import {
  LuPlus,
  LuTrash2,
  LuPencil as LuEdit3,
  LuSquareCheck as LuCheckSquare,
} from "react-icons/lu";

/**
 * ExerciseChecklistsTab Component
 * Presentational and controlled component for managing exercise checklists
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExerciseChecklistsTab({
  checklists = [],
  editingChecklistItem,
  setEditingChecklistItem,
  onSaveItem,
  onDeleteItem,
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-[#26332F]">
          รายการตรวจสอบความสมบูรณ์ (Checklist)
        </h3>
        <button
          type="button"
          onClick={() =>
            setEditingChecklistItem({
              title: "",
              description: "",
              score: 10,
              required: false,
              order: checklists.length + 1,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#ABD1C6] px-3.5 py-1.5 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9] transition cursor-pointer"
        >
          <LuPlus className="h-4 w-4" />
          <span>เพิ่มข้อ Checklist</span>
        </button>
      </div>

      {/* Form for Editing or Creating Checklist */}
      {editingChecklistItem && (
        <div className="rounded-2xl border-2 border-[#ABD1C6] bg-white p-5 shadow-sm space-y-4">
          <h4 className="font-bold text-sm text-[#004643] border-b border-[#E5E9E7] pb-2">
            {editingChecklistItem.index !== undefined ? "แก้ไขรายการ Checklist" : "เพิ่มรายการ Checklist"}
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="md:col-span-2">
              <label className="font-bold text-[#26332F]">หัวข้อ Checklist *</label>
              <input
                type="text"
                value={editingChecklistItem.title || ""}
                onChange={(e) =>
                  setEditingChecklistItem({
                    ...editingChecklistItem,
                    title: e.target.value,
                  })
                }
                placeholder="เช่น ตรวจสอบความถูกต้องของการต่อสายไฟ"
                className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-2"
              />
            </div>

            <div>
              <label className="font-bold text-[#26332F]">คะแนนที่ได้รับ</label>
              <input
                type="number"
                min="0"
                value={editingChecklistItem.score || 0}
                onChange={(e) =>
                  setEditingChecklistItem({
                    ...editingChecklistItem,
                    score: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-2 font-mono"
              />
            </div>

            <div className="md:col-span-3">
              <label className="font-bold text-[#26332F]">รายละเอียดเพิ่มเติม</label>
              <textarea
                rows={2}
                value={editingChecklistItem.description || ""}
                onChange={(e) =>
                  setEditingChecklistItem({
                    ...editingChecklistItem,
                    description: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-2"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="chk-req"
                checked={Boolean(editingChecklistItem.required)}
                onChange={(e) =>
                  setEditingChecklistItem({
                    ...editingChecklistItem,
                    required: e.target.checked,
                  })
                }
                className="rounded border-[#E5E9E7] text-[#004643] focus:ring-[#ABD1C6]"
              />
              <label htmlFor="chk-req" className="font-bold text-[#26332F]">
                จำเป็นต้องทำ (Required)
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E7]">
            <button
              type="button"
              onClick={() => setEditingChecklistItem(null)}
              className="rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#6B7773] hover:text-[#26332F]"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => onSaveItem(editingChecklistItem)}
              className="rounded-xl bg-[#ABD1C6] px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9]"
            >
              บันทึกข้อนี้
            </button>
          </div>
        </div>
      )}

      {/* Checklist List */}
      {checklists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E9E7] bg-white p-8 text-center text-[#6B7773] text-xs">
          ยังไม่มีข้อ Checklist คลิก &quot;เพิ่มข้อ Checklist&quot; เพื่อเริ่มต้น
        </div>
      ) : (
        <div className="space-y-3">
          {checklists.map((item, idx) => (
            <div
              key={item.id || idx}
              className="flex items-center justify-between p-4 rounded-2xl border border-[#E5E9E7] bg-white hover:border-[#ABD1C6] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643] shrink-0">
                  <LuCheckSquare className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#26332F] truncate">
                      {item.title}
                    </span>
                    {item.required && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700">
                        จำเป็น
                      </span>
                    )}
                    <span className="text-[10px] font-mono font-bold text-[#004643]">
                      +{item.score} คะแนน
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-[11px] text-[#6B7773] truncate max-w-md mt-0.5">
                      {item.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingChecklistItem({ ...item, index: idx })}
                  className="p-2 rounded-lg text-[#6B7773] hover:text-[#26332F] hover:bg-[#FAFAFA]"
                >
                  <LuEdit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteItem(idx)}
                  className="p-2 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                >
                  <LuTrash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ExerciseChecklistsTab;
