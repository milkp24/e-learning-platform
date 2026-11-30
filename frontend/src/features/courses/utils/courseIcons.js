import {
  LuBookOpen,
  LuCalculator,
  LuCode,
  LuCpu,
  LuDumbbell,
  LuFlaskConical,
  LuGlobe,
  LuLandmark,
  LuLanguages,
  LuLeaf,
  LuMusic,
  LuPalette,
} from "react-icons/lu";

// ======================================================
// ไอคอนของคอร์ส (courses.icon) แสดงบนหัวการ์ดคอร์ส
// key ต้องตรงกับ COURSE_ICONS ใน backend/app/models/classroom.py
// คอร์สที่ยังไม่เลือก (null) ใช้ DEFAULT_COURSE_ICON
// ======================================================

export const COURSE_ICONS = [
  { key: "code", label: "เขียนโปรแกรม", Icon: LuCode },
  { key: "book", label: "ภาษา/การอ่าน", Icon: LuBookOpen },
  { key: "calculator", label: "คณิตศาสตร์", Icon: LuCalculator },
  { key: "flask", label: "วิทยาศาสตร์", Icon: LuFlaskConical },
  { key: "globe", label: "สังคม/ภูมิศาสตร์", Icon: LuGlobe },
  { key: "languages", label: "ภาษาต่างประเทศ", Icon: LuLanguages },
  { key: "palette", label: "ศิลปะ", Icon: LuPalette },
  { key: "music", label: "ดนตรี", Icon: LuMusic },
  { key: "cpu", label: "เทคโนโลยี/IoT", Icon: LuCpu },
  { key: "leaf", label: "เกษตร/สิ่งแวดล้อม", Icon: LuLeaf },
  { key: "landmark", label: "ประวัติศาสตร์", Icon: LuLandmark },
  { key: "dumbbell", label: "สุขศึกษา/พละ", Icon: LuDumbbell },
];

export const DEFAULT_COURSE_ICON = LuBookOpen;

export function getCourseIcon(key) {
  return COURSE_ICONS.find((i) => i.key === key)?.Icon || DEFAULT_COURSE_ICON;
}
