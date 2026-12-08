import api from "./api";

// ======================================================
// Media Service — อัปโหลดรูปภาพ (รูปปกคอร์ส, รูปโปรไฟล์) ข้อ 22, 23
// POST /api/v1/media/images (multipart, คีย์ "file")
// Backend ตรวจชนิดไฟล์จากเนื้อไฟล์จริงและขนาดไม่เกิน 5 MB
// คืน relative_url ไว้บันทึกลงฐานข้อมูลแทน Base64
// ======================================================

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

/** ตรวจไฟล์ฝั่งหน้าเว็บก่อนอัปโหลด คืนข้อความผิดพลาด หรือ "" ถ้าผ่าน */
export function validateImageFile(file) {
  if (!file) return "กรุณาเลือกไฟล์รูปภาพ";
  if (!IMAGE_TYPES.includes(file.type)) return "รองรับเฉพาะไฟล์รูปภาพ PNG, JPG หรือ WEBP เท่านั้น";
  if (file.size > MAX_IMAGE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `รูปภาพต้องมีขนาดไม่เกิน 5 MB (ไฟล์นี้ ${mb} MB) กรุณาย่อรูปแล้วลองใหม่`;
  }
  return "";
}

// วิดีโอ: POST /api/v1/media/upload (เฉพาะผู้สอน/Admin) รับ MP4 หรือ WebM ไม่เกิน 50 MB
export const VIDEO_ACCEPT = "video/mp4,video/webm";
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const VIDEO_EXTENSIONS = /\.(mp4|webm)$/i;

/** ตรวจไฟล์วิดีโอก่อนอัปโหลด คืนข้อความผิดพลาด หรือ "" ถ้าผ่าน */
export function validateVideoFile(file) {
  if (!file) return "กรุณาเลือกไฟล์วิดีโอ";
  if (!VIDEO_EXTENSIONS.test(file.name || "")) return "รองรับเฉพาะไฟล์วิดีโอ MP4 หรือ WebM เท่านั้น";
  if (file.size > MAX_VIDEO_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `วิดีโอต้องมีขนาดไม่เกิน 50 MB (ไฟล์นี้ ${mb} MB) ถ้าไฟล์ใหญ่ให้อัปขึ้น YouTube แล้วใส่ลิงก์แทน`;
  }
  return "";
}

export const mediaService = {
  async uploadImage(file) {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/media/images", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  /** อัปโหลดวิดีโอ คืน { file_url, ... } โดย file_url เป็น path "/api/v1/media/uploads/<ไฟล์>" */
  async uploadVideo(file, onProgress) {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/media/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
    return response.data;
  },
};

export default mediaService;
