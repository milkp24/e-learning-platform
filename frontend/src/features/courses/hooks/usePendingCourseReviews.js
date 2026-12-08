import { useSyncExternalStore } from "react";
import api from "../../../services/api";

// ======================================================
// usePendingCourseReviews — จำนวน/รายการคอร์สที่ "รอตรวจสอบ" สำหรับผู้ที่อนุมัติคอร์สได้
// ใช้ร่วมกันระหว่างกระดิ่งแจ้งเตือนและตัวเลขบนเมนู "ตรวจคอร์สก่อนเผยแพร่"
// - ดึงจาก GET /classrooms?status=pending (Backend กรองตามสิทธิ์ให้แล้ว)
// - แสดงเฉพาะเมื่อ capabilities.can_review = true (Admin ที่มีสิทธิ์ courses.publish)
// - รีเฟรชทุก 60 วินาที, ตอนกลับมาที่แท็บ และทันทีหลังอนุมัติ/เปลี่ยนสถานะคอร์ส (event)
// ======================================================

export const PENDING_REVIEWS_CHANGED = "course-reviews-changed";
const POLL_MS = 60 * 1000;

let state = { canReview: false, courses: [], loaded: false };
const listeners = new Set();
let timer = null;
let inflight = null;

const emit = () => listeners.forEach((l) => l());

async function load() {
  if (inflight) return inflight;
  inflight = api
    .get("/classrooms", { params: { status: "pending" } })
    .then((res) => {
      const data = res.data || {};
      const canReview = Boolean(data.capabilities?.can_review);
      const list = Array.isArray(data.classrooms) ? data.classrooms : [];
      state = {
        canReview,
        // เรียงคอร์สที่ส่งมานานสุดก่อน (รอนานสุดควรตรวจก่อน)
        courses: canReview
          ? [...list].sort((a, b) => String(a.updated_at || "").localeCompare(String(b.updated_at || "")))
          : [],
        loaded: true,
      };
    })
    .catch(() => {
      // โหลดไม่ได้: ไม่แสดงตัวเลข (ดีกว่าแสดงค่าผิด)
      state = { canReview: false, courses: [], loaded: true };
    })
    .finally(() => {
      inflight = null;
      emit();
    });
  return inflight;
}

/** เรียกหลังเปลี่ยนสถานะคอร์ส เพื่อให้ตัวเลขอัปเดตทันที */
export function notifyCourseReviewsChanged() {
  window.dispatchEvent(new Event(PENDING_REVIEWS_CHANGED));
}

function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) {
    load();
    timer = window.setInterval(load, POLL_MS);
    window.addEventListener("focus", load);
    window.addEventListener(PENDING_REVIEWS_CHANGED, load);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
      window.removeEventListener(PENDING_REVIEWS_CHANGED, load);
    }
  };
}

const noopSubscribe = () => () => {};
const emptyState = { canReview: false, courses: [], loaded: false };

/** enabled=false (เช่น ผู้เรียน/ผู้สอน) ไม่ยิง API เลย */
export default function usePendingCourseReviews(enabled = true) {
  const snap = useSyncExternalStore(enabled ? subscribe : noopSubscribe, () => (enabled ? state : emptyState));
  return { ...snap, count: snap.courses.length, refresh: load };
}
