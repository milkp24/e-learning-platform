import api from "./api";

// ผลแบบทดสอบและแบบฝึกหัดของผู้ใช้ปัจจุบัน (GET /api/v1/users/me/results) — เมนู "ผลการเรียนของฉัน"
export async function getMyResults() {
  const response = await api.get("/users/me/results");
  return response.data;
}

export default { getMyResults };
