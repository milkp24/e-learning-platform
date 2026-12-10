import { useEffect, useRef, useState } from "react";
import { LuUpload, LuLink, LuX, LuYoutube } from "react-icons/lu";
import VideoPlayer, { isYouTubeUrl } from "../VideoPlayer";
import { mediaService, validateVideoFile, VIDEO_ACCEPT } from "../../../services/mediaService";

const UPLOAD_PREFIX = "/api/v1/media/uploads/";

const MODES = [
  { key: "upload", label: "อัปโหลดจากเครื่อง", icon: LuUpload },
  { key: "youtube", label: "ลิงก์ YouTube", icon: LuYoutube },
  { key: "url", label: "ลิงก์ไฟล์วิดีโอ", icon: LuLink },
];

function detectMode(value) {
  const v = (value || "").trim();
  if (!v) return "upload";
  if (v.includes(UPLOAD_PREFIX)) return "upload";
  if (isYouTubeUrl(v)) return "youtube";
  return "url";
}

/** ตรวจค่าวิดีโอก่อนบันทึก คืนข้อความผิดพลาด หรือ "" ถ้าผ่าน (Backend ตรวจซ้ำ) */
export function validateVideoValue(value) {
  const v = (value || "").trim();
  if (!v) return "";
  // ไฟล์ที่อัปโหลดเข้าระบบ: ทั้งแบบสั้น และแบบเต็มที่บันทึกไว้ก่อนแก้ (http://host/api/v1/media/uploads/...)
  if (v.startsWith(UPLOAD_PREFIX) || /^https?:\/\/[^/]+\/api\/v1\/media\/uploads\//i.test(v)) return "";
  if (!/^https:\/\//i.test(v)) return "ลิงก์วิดีโอต้องขึ้นต้นด้วย https://";
  return "";
}

/**
 * VideoSourceInput — ช่องใส่วิดีโอกลาง เลือกได้ 3 แหล่ง
 * 1. อัปโหลดไฟล์ MP4/WebM จากเครื่อง (ไม่เกิน 50 MB) → เก็บเป็น /api/v1/media/uploads/...
 * 2. ลิงก์ YouTube → เล่นผ่าน youtube-nocookie
 * 3. ลิงก์ไฟล์วิดีโอ https://... (.mp4/.webm)
 * ค่าที่ส่งออกเป็นข้อความเดียว (onChange(url)) ใช้กับ video_url ของคำถาม และ content_data ของแบบฝึกหัดได้เลย
 */
function VideoSourceInput({ value, onChange, label = "วิดีโอ", optional = true, onUploadingChange }) {
  const [mode, setMode] = useState(() => detectMode(value));
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    onUploadingChange?.(uploading);
  }, [uploading, onUploadingChange]);

  const current = (value || "").trim();
  const linkError =
    mode === "youtube" && current && !isYouTubeUrl(current)
      ? "ลิงก์นี้ไม่ใช่ YouTube เช่น https://www.youtube.com/watch?v=... หรือ https://youtu.be/..."
      : mode !== "upload"
      ? validateVideoValue(current)
      : "";

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setError("");
    // ค่าเดิมเป็นคนละแหล่ง ให้ล้างเพื่อไม่ให้บันทึกผิดชนิด
    if (current && detectMode(current) !== next) onChange("");
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateVideoFile(file);
    if (err) {
      setError(err);
      e.target.value = "";
      return;
    }
    setError("");
    setFileName(file.name);
    setUploading(true);
    setProgress(0);
    try {
      const res = await mediaService.uploadVideo(file, setProgress);
      // ใช้ path แบบสั้น (/api/v1/media/uploads/...) เหมือนรูปภาพ: ไม่ผูกกับชื่อโฮสต์ และผ่านการตรวจ https
      // (เดิมใช้ file_url แบบเต็ม http://localhost:5000/... จึงบันทึกคำถามไม่ได้ "ลิงก์วิดีโอต้องขึ้นต้นด้วย https://")
      onChange(res.relative_url || res.file_url || "");
    } catch (ex) {
      setError(ex.response?.data?.message || "อัปโหลดวิดีโอไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const clear = () => {
    onChange("");
    setFileName("");
    setError("");
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#26332F]">
          {label}
          {optional && <span className="font-normal text-[#6B7773]"> (ถ้ามี)</span>}
        </span>
        <div className="inline-flex rounded-xl border border-[#E5E9E7] bg-white p-0.5" role="tablist" aria-label="แหล่งวิดีโอ">
          {MODES.map(({ key, label: l, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              onClick={() => switchMode(key)}
              disabled={uploading}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                mode === key ? "bg-[#ABD1C6] text-[#004643]" : "text-[#6B7773] hover:bg-[#FAFAFA]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{l}</span>
            </button>
          ))}
        </div>
      </div>

      {mode === "upload" ? (
        current ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-900">
            <span className="truncate">อัปโหลดแล้ว{fileName ? `: ${fileName}` : ""}</span>
            <button type="button" onClick={clear} className="flex items-center gap-1 font-semibold hover:text-rose-600 cursor-pointer">
              <LuX className="h-3.5 w-3.5" aria-hidden="true" /> ลบ
            </button>
          </div>
        ) : (
          <label
            className={`flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-4 text-center text-xs transition ${
              uploading ? "border-[#ABD1C6] bg-[#ABD1C6]/10" : "border-[#E5E9E7] bg-white hover:border-[#ABD1C6] cursor-pointer"
            }`}
          >
            <LuUpload className="h-5 w-5 text-[#004643]" aria-hidden="true" />
            {uploading ? (
              <>
                <span className="font-semibold text-[#26332F]">กำลังอัปโหลด {fileName} ({progress}%)</span>
                <span className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#E5E9E7]">
                  <span className="block h-full bg-[#004643] transition-all" style={{ width: `${progress}%` }} />
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-[#26332F]">คลิกเพื่อเลือกไฟล์วิดีโอ</span>
                <span className="text-[#6B7773]">MP4 หรือ WebM ไม่เกิน 50 MB</span>
              </>
            )}
            <input ref={fileRef} type="file" accept={VIDEO_ACCEPT} onChange={handleFile} disabled={uploading} className="hidden" />
          </label>
        )
      ) : (
        <input
          type="url"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={mode === "youtube" ? "https://www.youtube.com/watch?v=..." : "https://example.com/video.mp4"}
          className={`w-full rounded-xl border bg-white px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-[#ABD1C6] ${
            linkError ? "border-rose-300" : "border-[#E5E9E7]"
          }`}
        />
      )}

      {(error || linkError) && <p className="text-[11px] text-rose-600">{error || linkError}</p>}

      {current && !linkError && !uploading && (
        <div className="rounded-xl border border-[#E5E9E7] bg-white p-2">
          <p className="mb-1 text-[11px] font-semibold text-[#6B7773]">ตัวอย่าง</p>
          <VideoPlayer url={current} />
        </div>
      )}
    </div>
  );
}

export default VideoSourceInput;
