import React from "react";
import {
  LuPlus,
  LuTrash2,
  LuPencil as LuEdit3,
  LuFileText,
  LuCode,
  LuImage,
  LuVideo,
} from "react-icons/lu";

/**
 * ExerciseContentsTab Component
 * Presentational and controlled component for managing exercise content items
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExerciseContentsTab({
  contents = [],
  editingContentItem,
  setEditingContentItem,
  onSaveItem,
  onDeleteItem,
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-[#26332F]">
          เนื้อหาประกอบแบบฝึกหัด (Text, Image, Video, Code Example)
        </h3>
        <button
          type="button"
          onClick={() =>
            setEditingContentItem({
              type: "text",
              title: "",
              caption: "",
              content_data: "",
              language: "javascript",
              order: contents.length + 1,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#ABD1C6] px-3.5 py-1.5 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9] transition cursor-pointer"
        >
          <LuPlus className="h-4 w-4" />
          <span>เพิ่มเนื้อหาใหม่</span>
        </button>
      </div>

      {/* Form for Editing or Creating Content */}
      {editingContentItem && (
        <div className="rounded-2xl border-2 border-[#ABD1C6] bg-white p-5 shadow-sm space-y-4">
          <h4 className="font-bold text-sm text-[#004643] border-b border-[#E5E9E7] pb-2">
            {editingContentItem.index !== undefined ? "แก้ไขเนื้อหา" : "เพิ่มเนื้อหาใหม่"}
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#26332F]">ประเภทเนื้อหา</label>
              <select
                value={editingContentItem.type}
                onChange={(e) =>
                  setEditingContentItem({ ...editingContentItem, type: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-2"
              >
                <option value="text">Text (ข้อความ/คำอธิบาย)</option>
                <option value="image">Image (รูปภาพจาก URL)</option>
                <option value="video">Video (วิดีโอจาก URL)</option>
                <option value="code_example">Code Example (ตัวอย่างโค้ด)</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-[#26332F]">หัวข้อ (Title / Caption)</label>
              <input
                type="text"
                value={editingContentItem.title || ""}
                onChange={(e) =>
                  setEditingContentItem({ ...editingContentItem, title: e.target.value })
                }
                placeholder="เช่น ภาพจำลองการต่อวงจร"
                className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-2"
              />
            </div>

            {editingContentItem.type === "code_example" && (
              <div>
                <label className="font-bold text-[#26332F]">ภาษาโค้ด (Language)</label>
                <input
                  type="text"
                  value={editingContentItem.language || "javascript"}
                  onChange={(e) =>
                    setEditingContentItem({ ...editingContentItem, language: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-2 font-mono"
                />
              </div>
            )}

            <div>
              <label className="font-bold text-[#26332F]">ลำดับการแสดงผล (Order)</label>
              <input
                type="number"
                value={editingContentItem.order || 1}
                onChange={(e) =>
                  setEditingContentItem({
                    ...editingContentItem,
                    order: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-2 font-mono"
              />
            </div>

            <div className="md:col-span-2">
              <label className="font-bold text-[#26332F]">
                {editingContentItem.type === "image" || editingContentItem.type === "video"
                  ? "URL ของไฟล์มีเดีย (Image / Video URL)"
                  : "เนื้อหาข้อมูล (Content Data / Source Code)"}
              </label>
              <textarea
                rows={editingContentItem.type === "code_example" ? 6 : 4}
                value={editingContentItem.content_data || ""}
                onChange={(e) =>
                  setEditingContentItem({
                    ...editingContentItem,
                    content_data: e.target.value,
                  })
                }
                placeholder={
                  editingContentItem.type === "image"
                    ? "https://example.com/image.png"
                    : editingContentItem.type === "video"
                    ? "https://example.com/video.mp4"
                    : "พิมพ์เนื้อหาข้อความหรือโค้ดที่นี่..."
                }
                className="mt-1 w-full rounded-xl border border-[#E5E9E7] bg-white p-3 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E7]">
            <button
              type="button"
              onClick={() => setEditingContentItem(null)}
              className="rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#6B7773] hover:text-[#26332F]"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => onSaveItem(editingContentItem)}
              className="rounded-xl bg-[#ABD1C6] px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9]"
            >
              บันทึกส่วนเนื้อหานี้
            </button>
          </div>
        </div>
      )}

      {/* Contents List */}
      {contents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E9E7] bg-white p-8 text-center text-[#6B7773] text-xs">
          ยังไม่มีเนื้อหาประกอบในแบบฝึกหัดนี้ คลิก &quot;เพิ่มเนื้อหาใหม่&quot; เพื่อเริ่มต้น
        </div>
      ) : (
        <div className="space-y-3">
          {contents.map((item, idx) => (
            <div
              key={item.id || idx}
              className="flex items-center justify-between p-4 rounded-2xl border border-[#E5E9E7] bg-white hover:border-[#ABD1C6] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ABD1C6]/30 text-[#004643] shrink-0">
                  {item.type === "image" ? (
                    <LuImage className="h-4 w-4" />
                  ) : item.type === "video" ? (
                    <LuVideo className="h-4 w-4" />
                  ) : item.type === "code_example" || item.type === "code" ? (
                    <LuCode className="h-4 w-4" />
                  ) : (
                    <LuFileText className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#26332F] truncate">
                      {item.title || item.caption || `เนื้อหาส่วนที่ ${idx + 1}`}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#FAFAFA] border border-[#E5E9E7] text-[#6B7773]">
                      {item.type}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7773] truncate max-w-md font-mono mt-0.5">
                    {item.content_data}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingContentItem({ ...item, index: idx })}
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

export default ExerciseContentsTab;
