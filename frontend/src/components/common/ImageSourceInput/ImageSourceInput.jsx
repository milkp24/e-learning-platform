import { useRef, useState } from "react";
import { LuUpload, LuLoader, LuTrash2, LuImageOff } from "react-icons/lu";
import { mediaService, validateImageFile, IMAGE_ACCEPT } from "../../../services/mediaService";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

// ======================================================
// ImageSourceInput — เลือกรูปภาพจากเครื่อง (อัปโหลดขึ้นเซิร์ฟเวอร์) หรือวาง URL รูปภาพ
// ใช้ตัวอัปโหลดเดียวกับหน้าบทเรียน: PNG / JPG / WEBP ไม่เกิน 5 MB (Backend ตรวจเนื้อไฟล์จริงซ้ำ)
// ค่า value ที่ได้: "/api/v1/media/uploads/<ไฟล์>" (อัปโหลด) หรือ "https://..." (URL)
// ======================================================

const UPLOAD_PATH = /^\/api\/v1\/media\/uploads\/[\w.-]+$/;
const HTTP_URL = /^https?:\/\/[^\s/$.?#][^\s]*$/i;

/** ตรวจที่มารูปภาพ คืนข้อความผิดพลาด หรือ "" ถ้าใช้ได้ (กติกาเดียวกับ Backend) */
export function validateImageSource(value) {
  const v = String(value || "").trim();
  if (!v) return "กรุณาเลือกไฟล์รูปภาพจากเครื่อง หรือวาง URL รูปภาพ";
  if (UPLOAD_PATH.test(v) || HTTP_URL.test(v)) return "";
  return "URL รูปภาพไม่ถูกต้อง ต้องขึ้นต้นด้วย http:// หรือ https:// (หรือกดเลือกไฟล์จากเครื่องแทน)";
}

function ImageSourceInput({ value = "", onChange, onUploadingChange, label = "รูปภาพ", error = "" }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);

  const setBusy = (busy) => {
    setUploading(busy);
    onUploadingChange?.(busy);
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // เลือกไฟล์เดิมซ้ำได้
    if (!file) return;
    const invalid = validateImageFile(file);
    if (invalid) {
      setUploadError(invalid);
      return;
    }
    setUploadError("");
    setBusy(true);
    try {
      const res = await mediaService.uploadImage(file);
      setLoadFailed(false);
      onChange?.(res.relative_url || res.file_url);
    } catch (err) {
      setUploadError(err.response?.data?.message || "อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  };

  const shownError = uploadError || error;
  const sourceOk = value && !validateImageSource(value);

  return (
    <div className="space-y-2">
      <label className="font-bold text-[#26332F]">
        {label} <span className="text-rose-600">*</span>
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#00332f] disabled:opacity-60 cursor-pointer"
        >
          {uploading ? <LuLoader className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LuUpload className="h-4 w-4" aria-hidden="true" />}
          {uploading ? "กำลังอัปโหลด..." : "เลือกรูปจากเครื่อง"}
        </button>
        <input ref={fileRef} type="file" accept={IMAGE_ACCEPT} onChange={handleFile} className="hidden" aria-label="เลือกไฟล์รูปภาพ" />
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setUploadError("");
            setLoadFailed(false);
            onChange?.(e.target.value);
          }}
          placeholder="หรือวาง URL รูปภาพ เช่น https://example.com/image.png"
          aria-invalid={shownError ? true : undefined}
          className={`w-full rounded-xl border bg-white p-2 font-mono text-xs ${shownError ? "border-rose-400" : "border-[#E5E9E7]"}`}
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              setUploadError("");
              setLoadFailed(false);
              onChange?.("");
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-[#E5E9E7] px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
          >
            <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" /> ล้าง
          </button>
        )}
      </div>
      <p className="text-[11px] text-[#6B7773]">รองรับ PNG, JPG, WEBP ขนาดไม่เกิน 5 MB</p>
      {shownError && (
        <p role="alert" className="text-xs font-semibold text-rose-700">
          {shownError}
        </p>
      )}
      {sourceOk && (
        <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2">
          {loadFailed ? (
            <p className="flex items-center gap-1.5 p-3 text-xs font-semibold text-rose-700">
              <LuImageOff className="h-4 w-4" aria-hidden="true" /> โหลดรูปจากที่อยู่นี้ไม่ได้ กรุณาตรวจ URL หรือเลือกไฟล์ใหม่
            </p>
          ) : (
            <img
              src={resolveMediaUrl(value)}
              alt="ตัวอย่างรูปภาพ"
              onError={() => setLoadFailed(true)}
              onLoad={() => setLoadFailed(false)}
              className="mx-auto max-h-48 rounded-lg object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}

export default ImageSourceInput;
