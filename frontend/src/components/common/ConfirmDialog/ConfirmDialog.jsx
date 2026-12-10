import { useEffect, useState } from "react";
import Modal from "../Modal";
import Button from "../Button";

// ======================================================
// ConfirmDialog Component (กล่องยืนยันการทำรายการ)
// ======================================================
// ใช้สำหรับยืนยัน Action สำคัญ เช่น ลบข้อมูล, เพิกถอนสิทธิ์, ปรับสถานะ
// requireText: ถ้าระบุ ผู้ใช้ต้องพิมพ์ข้อความนี้ให้ตรง (เช่น ชื่อรายการที่จะลบ) ปุ่มยืนยันจึงจะกดได้

function ConfirmDialog({
  isOpen = false,
  onClose,
  onConfirm,
  title = "ยืนยันการทำรายการ",
  message = "คุณแน่ใจหรือไม่ว่าต้องการดำเนินการนี้ การกระทำนี้อาจไม่สามารถย้อนกลับได้",
  confirmText = "ยืนยัน",
  cancelText = "ยกเลิก",
  variant = "danger",
  loading = false,
  requireText = "",
}) {
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (isOpen) setTyped("");
  }, [isOpen, requireText]);
  const needsTyping = Boolean(requireText);
  const matched = !needsTyping || typed.trim() === String(requireText).trim();

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      showClose={!loading}
    >
      <div className="space-y-6">
        <p className="text-xs sm:text-sm text-[#6B7773] leading-relaxed">
          {message}
        </p>

        {needsTyping && (
          <div className="space-y-1.5">
            <label htmlFor="confirm-require-text" className="block text-xs font-semibold text-[#26332F]">
              พิมพ์ <span className="font-bold text-rose-700 select-all">{requireText}</span> เพื่อยืนยัน
            </label>
            <input
              id="confirm-require-text"
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              disabled={loading}
              className="w-full rounded-xl border border-[#E5E9E7] bg-white px-3 py-2 text-sm text-[#26332F] focus:border-[#ABD1C6] focus:outline-none"
              placeholder={requireText}
            />
            {typed && !matched && (
              <p className="text-[11px] text-rose-700">ชื่อยังไม่ตรง กรุณาพิมพ์ให้ตรงทุกตัวอักษร</p>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </Button>

          <Button
            variant={variant}
            size="sm"
            onClick={onConfirm}
            loading={loading}
            disabled={!matched || loading}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
