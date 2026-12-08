import api from "./api";
import { notifyCourseReviewsChanged } from "../features/courses/hooks/usePendingCourseReviews";

// ======================================================
// Classroom Service (บริการจัดการคอร์สเรียน บทเรียน ตอนย่อย และเนื้อหา)
// โครงสร้าง 4 ระดับ: Course (Classroom) -> Chapter (Lesson) -> Episode -> Content
// ======================================================

export const classroomService = {
  // ====================================================
  // 0. Phase 2: สิทธิ์คอร์สตามโรงเรียน / ระดับชั้น / รายบุคคล
  // ====================================================

  // รายชื่อโรงเรียนและระดับชั้นสำหรับฟอร์ม (GET /api/v1/classrooms/school-access/options)
  async getSchoolAccessOptions() {
    const response = await api.get("/classrooms/school-access/options");
    return response.data;
  },

  // สิทธิ์โรงเรียนที่บันทึกไว้ของคอร์ส (GET /api/v1/classrooms/:id/school-access)
  async getSchoolAccess(classroomId) {
    const response = await api.get(`/classrooms/${classroomId}/school-access`);
    return response.data;
  },

  // บันทึกสิทธิ์โรงเรียน { mode, all_grades, schools: [{ school_id, grades }] }
  async updateSchoolAccess(classroomId, data) {
    const response = await api.put(`/classrooms/${classroomId}/school-access`, data);
    return response.data;
  },

  // ผู้เรียนของคอร์ส แยกตามที่มาของสิทธิ์ (GET /api/v1/classrooms/:id/learners)
  async getLearners(classroomId) {
    const response = await api.get(`/classrooms/${classroomId}/learners`);
    return response.data;
  },

  // Phase 2 ข้อ 18–19: ความก้าวหน้าและคะแนนของผู้เรียนทั้งคอร์ส (GET /api/v1/classrooms/:id/gradebook)
  async getGradebook(classroomId) {
    const response = await api.get(`/classrooms/${classroomId}/gradebook`);
    return response.data;
  },

  // ผู้สอนปลดล็อกบทถัดไปให้ผู้เรียนรายคน โดยไม่ต้องสอบแบบทดสอบท้ายบทของ lessonId ให้ผ่าน
  // (POST /api/v1/classrooms/:id/learners/:userId/quiz-waivers)
  async grantQuizWaiver(classroomId, userId, lessonId, reason) {
    const response = await api.post(`/classrooms/${classroomId}/learners/${userId}/quiz-waivers`, {
      lesson_id: lessonId,
      reason: reason || null,
    });
    return response.data;
  },

  // ยกเลิกการปลดล็อก (DELETE /api/v1/classrooms/:id/learners/:userId/quiz-waivers/:lessonId)
  async revokeQuizWaiver(classroomId, userId, lessonId) {
    const response = await api.delete(`/classrooms/${classroomId}/learners/${userId}/quiz-waivers/${lessonId}`);
    return response.data;
  },

  // ความก้าวหน้ารายคน (GET /api/v1/classrooms/:id/learners/:userId/progress)
  async getLearnerProgress(classroomId, userId) {
    const response = await api.get(`/classrooms/${classroomId}/learners/${userId}/progress`);
    return response.data;
  },

  // ดาวน์โหลดตารางคะแนนเป็น CSV (GET /api/v1/classrooms/:id/gradebook/export)
  async downloadGradebookCsv(classroomId) {
    let response;
    try {
      response = await api.get(`/classrooms/${classroomId}/gradebook/export`, { responseType: "blob" });
    } catch (err) {
      const blob = err.response?.data;
      if (blob instanceof Blob) {
        try {
          const data = JSON.parse(await blob.text());
          if (data?.message) err.response.data = data;
        } catch {
          // ไม่ใช่ JSON ใช้ข้อความเดิม
        }
      }
      throw err;
    }
    const disposition = response.headers?.["content-disposition"] || "";
    const match = disposition.match(/filename="?([^";]+)"?/);
    const filename = match ? match[1] : "gradebook.csv";
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return filename;
  },

  // ค้นผู้ใช้เพื่อเพิ่มรายคน (GET /api/v1/classrooms/:id/learners/search?search=)
  async searchLearnerCandidates(classroomId, search) {
    const response = await api.get(`/classrooms/${classroomId}/learners/search`, { params: { search } });
    return response.data;
  },

  // เพิ่มรายคน / ยกเว้น { user_id, type: "include" | "exclude", course_role }
  async setLearnerOverride(classroomId, data) {
    const response = await api.post(`/classrooms/${classroomId}/overrides`, data);
    return response.data;
  },

  // นำสิทธิ์รายบุคคลออก (คืนสิทธิ์ / เลิกเพิ่มรายคน)
  async removeLearnerOverride(classroomId, userId) {
    const response = await api.delete(`/classrooms/${classroomId}/overrides/${userId}`);
    return response.data;
  },

  // ====================================================
  // 1. จัดการคอร์สเรียน (Courses / Classrooms)
  // ====================================================

  // ดึงรายการคอร์สเรียนทั้งหมด (GET /api/v1/classrooms)
  async getClassrooms() {
    const response = await api.get("/classrooms");
    return response.data;
  },

  // ดึงรายการหมวดหมู่คอร์สทั้งหมด (GET /api/v1/classrooms/categories)
  async getCategories() {
    const response = await api.get("/classrooms/categories");
    return response.data;
  },

  // ดึงรายการคอร์สที่ฉันลงทะเบียนไว้ (GET /api/v1/classrooms/my-enrollments)
  async getMyEnrollments() {
    const response = await api.get("/classrooms/my-enrollments");
    return response.data;
  },

  // สร้างคอร์สเรียนใหม่ (POST /api/v1/classrooms)
  async createClassroom(data) {
    const response = await api.post("/classrooms", data);
    return response.data;
  },

  // ดึงรายละเอียดคอร์สเรียน (GET /api/v1/classrooms/:id)
  async getClassroom(classroomId) {
    const response = await api.get(`/classrooms/${classroomId}`);
    return response.data;
  },

  // แก้ไขข้อมูลคอร์สเรียน (PUT /api/v1/classrooms/:id)
  async updateClassroom(classroomId, data) {
    const response = await api.put(`/classrooms/${classroomId}`, data);
    return response.data;
  },

  // เปลี่ยนสถานะคอร์ส (POST /api/v1/classrooms/:id/status)
  // ผลลัพธ์ขึ้นกับสิทธิ์: ขอ "active" แต่ไม่มีสิทธิ์ courses.publish → กลายเป็นรอตรวจสอบ
  async changeClassroomStatus(classroomId, status) {
    const response = await api.post(`/classrooms/${classroomId}/status`, { status });
    notifyCourseReviewsChanged();
    return response.data;
  },

  // อนุมัติ / ไม่อนุมัติคอร์สที่รอตรวจสอบ (POST /api/v1/classrooms/:id/review)
  async reviewClassroom(classroomId, approve, note = "") {
    const response = await api.post(`/classrooms/${classroomId}/review`, { approve, note });
    notifyCourseReviewsChanged();
    return response.data;
  },

  // ลบคอร์สเรียน (DELETE /api/v1/classrooms/:id)
  async deleteClassroom(classroomId) {
    const response = await api.delete(`/classrooms/${classroomId}`);
    return response.data;
  },

  // ====================================================
  // 2. จัดการสมาชิกและการลงทะเบียน (Enrollment)
  // ====================================================

  // ดูรายชื่อสมาชิกในคอร์สเรียน (GET /api/v1/classrooms/:id/members)
  async getMembers(classroomId) {
    const response = await api.get(`/classrooms/${classroomId}/members`);
    return response.data;
  },

  // นักเรียนลงทะเบียนเรียน (POST /api/v1/classrooms/:id/join)
  async joinClassroom(classroomId) {
    const response = await api.post(`/classrooms/${classroomId}/join`);
    return response.data;
  },

  // เพิ่มสมาชิกเข้าคอร์สเรียนโดยตรง (POST /api/v1/classrooms/:id/members)
  async addMember(classroomId, emailOrUserId) {
    // ส่งเป็นอีเมลถ้ามี @ (ผู้ใช้ไม่ต้องรู้รหัส UUID) ไม่เช่นนั้นส่งเป็น user_id แบบเดิม
    const value = String(emailOrUserId || "").trim();
    const body = value.includes("@") ? { email: value } : { user_id: value };
    const response = await api.post(`/classrooms/${classroomId}/members`, body);
    return response.data;
  },

  // นำสมาชิกออกจากคอร์สเรียน (DELETE /api/v1/classrooms/:id/members/:userId)
  async removeMember(classroomId, userId) {
    const response = await api.delete(`/classrooms/${classroomId}/members/${userId}`);
    return response.data;
  },

  // ====================================================
  // 3. จัดการบทเรียน (Chapters / Lessons)
  // ====================================================

  // ดึงรายการบทเรียนในคอร์ส (GET /api/v1/classrooms/:id/lessons)
  async getLessons(classroomId) {
    const response = await api.get(`/classrooms/${classroomId}/lessons`);
    return response.data;
  },

  // สร้างบทเรียนใหม่ (POST /api/v1/classrooms/:id/lessons)
  async createLesson(classroomId, data) {
    const response = await api.post(`/classrooms/${classroomId}/lessons`, data);
    return response.data;
  },

  // ดูรายละเอียดบทเรียนเดี่ยว (GET /api/v1/lessons/:id)
  async getLesson(lessonId) {
    const response = await api.get(`/lessons/${lessonId}`);
    return response.data;
  },

  // แก้ไขบทเรียน (PUT /api/v1/lessons/:id)
  async updateLesson(lessonId, data) {
    const response = await api.put(`/lessons/${lessonId}`, data);
    return response.data;
  },

  // ลบบทเรียน (DELETE /api/v1/lessons/:id)
  async deleteLesson(lessonId) {
    const response = await api.delete(`/lessons/${lessonId}`);
    return response.data;
  },

  // ====================================================
  // 4. จัดการตอนย่อย (Episodes)
  // ====================================================

  // ดึงรายการ Episodes ในบทเรียน (GET /api/v1/lessons/:id/episodes)
  async getEpisodes(lessonId) {
    const response = await api.get(`/lessons/${lessonId}/episodes`);
    return response.data;
  },

  // สร้าง Episode ใหม่ (POST /api/v1/lessons/:id/episodes)
  async createEpisode(lessonId, data) {
    const response = await api.post(`/lessons/${lessonId}/episodes`, data);
    return response.data;
  },

  // ดูรายละเอียด Episode และเนื้อหาภายใน (GET /api/v1/episodes/:id)
  async getEpisode(episodeId) {
    const response = await api.get(`/episodes/${episodeId}`);
    return response.data;
  },

  // แก้ไขข้อมูล Episode (PUT /api/v1/episodes/:id)
  async updateEpisode(episodeId, data) {
    const response = await api.put(`/episodes/${episodeId}`, data);
    return response.data;
  },

  // ลบ Episode (DELETE /api/v1/episodes/:id)
  async deleteEpisode(episodeId) {
    const response = await api.delete(`/episodes/${episodeId}`);
    return response.data;
  },

  // ====================================================
  // 5. จัดการเนื้อหา (Contents)
  // ====================================================

  // ดึงเนื้อหาทั้งหมดใน Episode (GET /api/v1/episodes/:id/contents)
  async getEpisodeContents(episodeId) {
    const response = await api.get(`/episodes/${episodeId}/contents`);
    return response.data;
  },

  // เพิ่มเนื้อหาใหม่ลงใน Episode (POST /api/v1/episodes/:id/contents)
  async addEpisodeContent(episodeId, data) {
    const response = await api.post(`/episodes/${episodeId}/contents`, data);
    return response.data;
  },

  // ดึงเนื้อหาทั้งหมดใน Lesson (GET /api/v1/lessons/:id/contents)
  async getContents(lessonId) {
    const response = await api.get(`/lessons/${lessonId}/contents`);
    return response.data;
  },

  // Legacy: เพิ่มเนื้อหาลงใน Lesson (POST /api/v1/lessons/:id/contents)
  async addContent(lessonId, data) {
    const response = await api.post(`/lessons/${lessonId}/contents`, data);
    return response.data;
  },

  // แก้ไขเนื้อหา (PUT /api/v1/contents/:id)
  async updateContent(contentId, data) {
    const response = await api.put(`/contents/${contentId}`, data);
    return response.data;
  },

  // ลบเนื้อหา (DELETE /api/v1/contents/:id)
  async deleteContent(contentId) {
    const response = await api.delete(`/contents/${contentId}`);
    return response.data;
  },

  // ====================================================
  // ความคืบหน้าการเรียน (ข้อ 24, 25) เฉพาะผู้เรียนที่ลงทะเบียนในคอร์ส
  // ====================================================

  // เปิดบทเรียน: "ยังไม่เรียน" -> "กำลังเรียน" (POST /api/v1/lessons/:id/progress/start)
  async startLesson(lessonId) {
    const response = await api.post(`/lessons/${lessonId}/progress/start`);
    return response.data;
  },

  // ปุ่ม "เรียนจบแล้ว" (POST /api/v1/lessons/:id/complete)
  async completeLesson(lessonId) {
    const response = await api.post(`/lessons/${lessonId}/complete`);
    return response.data;
  },

  // ตอบคำถามแทรกในบทเรียน (POST /api/v1/contents/:id/check-answer)
  // payload = { option_id } หรือ { text_answer } ได้ผลตรวจ เฉลย และความคืบหน้าของบทกลับมา
  async answerCheck(contentId, payload) {
    const response = await api.post(`/contents/${contentId}/check-answer`, payload);
    return response.data;
  },

  // บันทึกตำแหน่งการดูวิดีโอ (PUT /api/v1/contents/:id/progress)
  async saveVideoProgress(contentId, positionSeconds, durationSeconds) {
    const response = await api.put(`/contents/${contentId}/progress`, {
      position_seconds: positionSeconds,
      duration_seconds: durationSeconds,
    });
    return response.data;
  },

  // ====================================================
  // 5. Dashboard Data (Real Database Data 100%)
  // ====================================================

  // ดึงข้อมูลภาพรวมแดชบอร์ดของผู้สอน (GET /api/v1/instructor/dashboard)
  async getInstructorDashboard() {
    const response = await api.get("/instructor/dashboard");
    return response.data;
  },

  // ดึงสถิติภาพรวมแพลตฟอร์มสำหรับ Public / Guest (GET /api/v1/classrooms/public/stats)
  async getPlatformStats() {
    const response = await api.get("/classrooms/public/stats");
    return response.data;
  },

  // ดึงข้อมูลแดชบอร์ดของผู้เรียน (GET /api/v1/student/dashboard)
  async getStudentDashboard() {
    const response = await api.get("/student/dashboard");
    return response.data;
  },
};

export default classroomService;
