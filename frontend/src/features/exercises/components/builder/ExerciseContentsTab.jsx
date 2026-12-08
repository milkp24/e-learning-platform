import React, { useState } from "react";
import VideoSourceInput from "../../../../components/common/VideoSourceInput";
import ImageSourceInput, { validateImageSource } from "../../../../components/common/ImageSourceInput";
import ContentSection from "../ContentSection";
import { resolveMediaUrl } from "../../../../utils/mediaUrl";
import {
  LuPlus,
  LuTrash2,
  LuPencil as LuEdit3,
  LuFileText,
  LuCode,
  LuImage,
  LuVideo,
  LuEye,
  LuEyeOff,
  LuImageOff,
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
  // รูปภาพ: ข้อความผิดพลาดและสถานะกำลังอัปโหลด (ห้ามบันทึกระหว่างอัปโหลด / ที่มารูปไม่ถูกต้อง)
  const [imageError, setImageError] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  // ดูตัวอย่างเนื้อหาแบบเดียวกับที่ผู้เรียนเห็น (ไม่ต้องเข้าไปแก้ไขทีละรายการ)
  const [showLearnerPreview, setShowLearnerPreview] = useState(false);

  const handleSave = () => {
    if (editingContentItem?.type === "image") {
      if (imageUploading) {
        setImageError("กำลังอัปโหลดรูปภาพ กรุณารอสักครู่");
        return;
      }
      const err = validateImageSource(editingContentItem.content_data);
      if (err) {
        setImageError(err);
        return;
      }
    }
    setImageError("");
    onSaveItem(editingContentItem);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-[#26332F]">
          เนื้อหาประกอบแบบฝึกหัด (Text, Image, Video, Code Example)
        </h3>
        <div className="flex flex-wrap items-center gap-2">
        {contents.length > 0 && (
          <button
            type="button"
            onClick={() => setShowLearnerPreview((v) => !v)}
            aria-pressed={showLearnerPreview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-1.5 text-xs font-bold text-[#26332F] hover:border-[#ABD1C6] transition cursor-pointer"
          >
            {showLearnerPreview ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
            <span>{showLearnerPreview ? "ซ่อนตัวอย่าง" : "ดูแบบที่ผู้เรียนเห็น"}</span>
          </button>
        )}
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
      </div>

      {/* ตัวอย่างแบบที่ผู้เรียนเห็น (ใช้คอมโพเนนต์เดียวกับหน้าทำแบบฝึกหัด) */}
      {showLearnerPreview && contents.length > 0 && (
        <div className="rounded-2xl border-2 border-dashed border-[#ABD1C6] bg-[#FAFAFA] p-4 space-y-2">
          <p className="text-[11px] font-bold text-[#004643]">ตัวอย่างที่ผู้เรียนจะเห็น (รวมรายการที่ยังไม่ได้กด "บันทึกแบบฝึกหัด")</p>
          <ContentSection contents={contents} />
        </div>
      )}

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
                <option value="image">Image (อัปโหลดรูป / URL)</option>
                <option value="video">Video (อัปโหลด / YouTube / ลิงก์)</option>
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

            {editingContentItem.type === "image" ? (
              <div className="md:col-span-2">
                <ImageSourceInput
                  value={editingContentItem.content_data || ""}
                  onChange={(url) => {
                    setImageError("");
                    setEditingContentItem((prev) => ({ ...prev, content_data: url }));
                  }}
                  onUploadingChange={setImageUploading}
                  label="รูปภาพ"
                  error={imageError}
                />
              </div>
            ) : editingContentItem.type === "video" ? (
              <div className="md:col-span-2">
                <VideoSourceInput
                  value={editingContentItem.content_data || ""}
                  onChange={(url) => setEditingContentItem((prev) => ({ ...prev, content_data: url }))}
                  label="วิดีโอ"
                  optional={false}
                />
              </div>
            ) : (
            <div className="md:col-span-2">
              <label className="font-bold text-[#26332F]">
                {editingContentItem.type === "image"
                  ? "URL ของรูปภาพ (Image URL)"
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
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E9E7]">
            <button
              type="button"
              onClick={() => {
                setImageError("");
                setEditingContentItem(null);
              }}
              className="rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#6B7773] hover:text-[#26332F]"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={imageUploading}
              className="rounded-xl bg-[#ABD1C6] px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-[#9cc4b9] disabled:opacity-60"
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
              className="flex items-start justify-between gap-3 p-4 rounded-2xl border border-[#E5E9E7] bg-white hover:border-[#ABD1C6] transition"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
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
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#26332F] truncate">
                      {item.title || item.caption || `เนื้อหาส่วนที่ ${idx + 1}`}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#FAFAFA] border border-[#E5E9E7] text-[#6B7773]">
                      {item.type}
                    </span>
                  </div>
                  <ContentItemPreview item={item} />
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

// ตัวอย่างย่อของเนื้อหาแต่ละรายการในหน้าแก้ไข
function ContentItemPreview({ item }) {
  const [imgFailed, setImgFailed] = useState(false);
  const data = String(item.content_data || "");
  const type = (item.type || "").toLowerCase();

  if (type === "image") {
    return imgFailed || !data ? (
      <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700">
        <LuImageOff className="h-3.5 w-3.5" aria-hidden="true" /> โหลดรูปไม่ได้ กรุณาแก้ไขรูปภาพ
      </p>
    ) : (
      <img
        src={resolveMediaUrl(data)}
        alt={item.caption || item.title || "รูปภาพประกอบ"}
        onError={() => setImgFailed(true)}
        className="mt-1.5 h-24 max-w-[240px] rounded-lg border border-[#E5E9E7] bg-[#FAFAFA] object-contain"
      />
    );
  }
  if (type === "code" || type === "code_example") {
    const lines = data.split("\n");
    return (
      <pre className="mt-1.5 max-w-xl overflow-hidden rounded-lg bg-[#1E1E1E] px-3 py-2 font-mono text-[11px] leading-relaxed text-gray-100">
        {lines.slice(0, 4).join("\n")}
        {lines.length > 4 && `\n… (อีก ${lines.length - 4} บรรทัด)`}
      </pre>
    );
  }
  if (type === "video") {
    return <p className="mt-0.5 truncate max-w-md font-mono text-[11px] text-[#6B7773]">วิดีโอ: {data}</p>;
  }
  return <p className="mt-1 line-clamp-2 max-w-xl whitespace-pre-wrap text-[11px] text-[#6B7773]">{data}</p>;
}

export default ExerciseContentsTab;
