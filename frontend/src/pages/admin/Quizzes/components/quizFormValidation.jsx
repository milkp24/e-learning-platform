// ======================================================
// ตรวจข้อมูลฟอร์มแบบทดสอบ (สร้าง/แก้ไข) ก่อนส่ง: ข้อความภาษาไทยที่อ่านเข้าใจ (UAT-058-03)
// ใช้แทนการตรวจของเบราว์เซอร์ ซึ่งแสดงเป็นป๊อปอัปภาษาตามเบราว์เซอร์
// ======================================================

const isBlank = (v) => v === "" || v === null || v === undefined;

/** คืนรายการข้อความ error (ว่าง = ผ่าน) */
export function validateQuizForm({ title, courseId, requireCourse = true, passingScore, maxAttempts, timeLimit, openAt, closeAt }) {
  const errors = [];
  if (!String(title || "").trim()) errors.push("กรุณากรอกชื่อแบบทดสอบ");
  if (requireCourse && !courseId) errors.push("กรุณาเลือกคอร์สเรียนที่สังกัด");

  if (isBlank(passingScore)) {
    errors.push("กรุณากรอกเกณฑ์ผ่าน (0–100%)");
  } else {
    const p = Number(passingScore);
    if (!Number.isFinite(p) || p < 0 || p > 100) errors.push("เกณฑ์ผ่านต้องเป็นตัวเลขระหว่าง 0 ถึง 100");
  }

  if (!isBlank(maxAttempts)) {
    const m = Number(maxAttempts);
    if (!Number.isInteger(m) || m < 1) errors.push("จำนวนครั้งที่ทำได้ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป (เว้นว่าง = ไม่จำกัด)");
  }
  if (!isBlank(timeLimit)) {
    const t = Number(timeLimit);
    if (!Number.isInteger(t) || t < 1) errors.push("เวลาสอบต้องเป็นจำนวนเต็มตั้งแต่ 1 นาทีขึ้นไป (เว้นว่าง = ไม่จำกัด)");
  }
  if (openAt && closeAt && openAt >= closeAt) errors.push("วันปิดแบบทดสอบต้องอยู่หลังวันเปิด");
  return errors;
}

/** กล่องแสดงข้อความ error ของฟอร์ม */
export function FormErrors({ errors }) {
  if (!errors || errors.length === 0) return null;
  return (
    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
      <p className="font-bold mb-1">ยังบันทึกไม่ได้ กรุณาแก้ไขข้อมูลต่อไปนี้</p>
      <ul className="list-disc pl-5 space-y-0.5">
        {errors.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    </div>
  );
}
