// ======================================================
// auditLogFormat — แปลงข้อมูล Audit Log เป็นข้อความภาษาไทยที่อ่านเข้าใจ
// ใช้ร่วมกันระหว่างหน้า Audit Log และ "กิจกรรมล่าสุด" บน Dashboard
// ======================================================

export const ENTITY_LABELS = {
  user: "ผู้ใช้", course: "คอร์ส", classroom: "คอร์ส", quiz: "แบบทดสอบ", question: "คำถาม",
  exercise: "แบบฝึกหัด", school: "โรงเรียน", role: "บทบาท", lesson: "บทเรียน",
  password_reset_token: "การตั้งรหัสผ่านใหม่", system_settings: "การตั้งค่าระบบ",
};

export const DETAIL_LABELS = {
  title: "ชื่อ", email: "อีเมล", reason: "สาเหตุ", fields: "ข้อมูลที่แก้", change: "การเปลี่ยนแปลง",
  from: "จาก", to: "เป็น", note: "หมายเหตุ", question_text: "คำถาม", question_type: "ประเภทคำถาม",
  quiz_title: "แบบทดสอบ", quiz_id: "รหัสแบบทดสอบ", course_id: "รหัสคอร์ส", lesson_id: "รหัสบทเรียน",
  school_name: "โรงเรียน", school_code: "รหัสโรงเรียน", status: "สถานะ", creator_email: "ผู้สร้าง",
  role_name: "บทบาท", permissions_count: "จำนวนสิทธิ์", created_email: "บัญชีที่สร้าง",
  display_name: "ชื่อที่แสดง", roles: "บทบาท", target_email: "บัญชีเป้าหมาย", result: "ผลลัพธ์",
  course_title: "คอร์ส", lesson_title: "บทเรียน", exercise_title: "แบบฝึกหัด", name: "ชื่อ",
};

// คีย์ที่เป็นข้อมูลภายใน ไม่ต้องแสดงในสรุปสั้น (ยังดูได้ในหน้า Audit Log)
const HIDDEN_IN_SUMMARY = new Set([
  "actor_user_id", "previous_overrides", "new_overrides", "permissions", "quiz_id", "course_id", "lesson_id",
]);

const VALUE_LABELS = {
  SUCCESS: "สำเร็จ", FAILED: "ไม่สำเร็จ", active: "ใช้งาน", inactive: "ปิดใช้งาน", suspended: "ระงับ",
  draft: "ฉบับร่าง", pending: "รอตรวจ", archived: "เก็บถาวร",
  super_admin: "Super Admin", admin: "Admin", instructor: "ผู้สอน", student: "ผู้เรียน",
};

export const formatDetailValue = (value) => {
  if (value == null || value === "") return "-";
  if (Array.isArray(value)) return value.map((v) => VALUE_LABELS[v] || v).join(", ") || "-";
  if (typeof value === "object") return JSON.stringify(value);
  return VALUE_LABELS[value] || String(value);
};

/** สรุปรายละเอียดเป็นข้อความสั้น เช่น "โรงเรียน: ทดสอบ · รหัสโรงเรียน: u121" */
export function summarizeDetails(details, max = 3) {
  if (details == null || details === "") return "";
  if (typeof details !== "object" || Array.isArray(details)) return formatDetailValue(details);
  return Object.entries(details)
    .filter(([k, v]) => !HIDDEN_IN_SUMMARY.has(k) && v != null && v !== "" && typeof v !== "object")
    .slice(0, max)
    .map(([k, v]) => `${DETAIL_LABELS[k] || k}: ${formatDetailValue(v)}`)
    .join(" · ");
}
