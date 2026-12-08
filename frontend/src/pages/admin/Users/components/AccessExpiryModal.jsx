import { useEffect, useState } from "react";
import { LuX, LuCalendarClock } from "react-icons/lu";
import adminService from "../../../../services/adminService";
import { bangkokDatePlusDays, formatExpiryDate, toBangkokDateInput } from "../../../../utils/accessExpiry";

const PRESETS = [
  { label: "30 วัน", days: 30 },
  { label: "1 ภาคเรียน (6 เดือน)", days: 183 },
  { label: "1 ปี", days: 365 },
];

/**
 * AccessExpiryModal (ข้อ 1.7 กำหนดอายุสิทธิ์การใช้งาน)
 * Super Admin กำหนดวันสุดท้ายที่ใช้งานได้ (ถึง 23:59 น. ตามเวลาไทย) หรือไม่มีวันหมดอายุ
 * เลยวันแล้วผู้ใช้เข้าสู่ระบบไม่ได้ และถูกออกจากระบบทันที · บันทึก Audit Log ทุกครั้ง
 */
function AccessExpiryModal({ isOpen, onClose, user, onSaved }) {
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setDate(toBangkokDateInput(user?.access_expires_at));
      setError("");
    }
  }, [isOpen, user?.user_id, user?.access_expires_at]);

  if (!isOpen || !user) return null;

  const displayName = user.profile?.display_name || user.email?.split("@")[0] || "ผู้ใช้งาน";
  const today = bangkokDatePlusDays(0);
  const isPast = date && date < today;

  const save = async (value) => {
    setSaving(true);
    setError("");
    try {
      const res = await adminService.setUserAccessExpiry(user.user_id, value);
      onSaved?.(res.user, res.message);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "บันทึกอายุสิทธิ์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#26332F]/50 p-4 backdrop-blur-xs" role="dialog" aria-modal="true" aria-labelledby="access-expiry-title">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!date) {
            setError("กรุณาเลือกวันหมดอายุ หรือกด \"ไม่มีวันหมดอายุ\"");
            return;
          }
          save(date);
        }}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#E5E9E7] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5E9E7] bg-[#F4F8F6] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ABD1C6]/40 text-[#004643]">
              <LuCalendarClock className="h-5 w-5" />
            </span>
            <h2 id="access-expiry-title" className="text-base font-black text-[#26332F]">อายุสิทธิ์การใช้งาน</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิดหน้าต่าง" className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E9E7] bg-white text-[#6B7773] hover:bg-gray-100 cursor-pointer">
            <LuX className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-xs">
            <p className="font-bold text-[#26332F]">{displayName}</p>
            <p className="font-mono text-[#6B7773]">{user.email}</p>
            <p className="mt-1 text-[#26332F]">
              ตอนนี้: {user.access_expires_at ? `ใช้ได้ถึง ${formatExpiryDate(user.access_expires_at)}${user.access_expired ? " (หมดอายุแล้ว)" : ""}` : "ไม่มีวันหมดอายุ"}
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">{error}</div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#26332F]">ใช้งานได้ถึงวันที่ (ถึง 23:59 น.)</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-2.5 text-sm focus:border-[#004643] focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.days}
                type="button"
                onClick={() => setDate(bangkokDatePlusDays(p.days))}
                className="rounded-lg border border-[#E5E9E7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#26332F] hover:border-[#ABD1C6] cursor-pointer"
              >
                + {p.label}
              </button>
            ))}
          </div>

          {isPast && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              วันที่ผ่านมาแล้ว: ผู้ใช้จะหมดสิทธิ์ทันทีและถูกออกจากระบบ
            </p>
          )}
          <p className="text-[11px] text-[#6B7773]">
            เลยวันหมดอายุแล้วผู้ใช้เข้าสู่ระบบไม่ได้จนกว่าจะต่ออายุ การเปลี่ยนแปลงถูกบันทึกใน Audit Log
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#E5E9E7] px-6 py-4">
          <button
            type="button"
            disabled={saving || !user.access_expires_at}
            onClick={() => save(null)}
            className="rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-2 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            ไม่มีวันหมดอายุ
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#003835] disabled:opacity-60 cursor-pointer"
          >
            {saving ? "กำลังบันทึก..." : "บันทึก"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AccessExpiryModal;
