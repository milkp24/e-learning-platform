import api from "../../../services/api";

/**
 * quizService.js
 * บริการเชื่อมต่อ API สำหรับระบบแบบทดสอบและข้อสอบ (Examination Engine)
 * เชื่อมต่อกับ Backend RESTful API: /api/v1/quizzes และ /api/v1/exams
 */
const quizService = {
  /**
   * ดึงรายการแบบทดสอบทั้งหมด หรือกรองตาม course_id
   */
  async getQuizzes(params = {}) {
    const response = await api.get("/quizzes", { params });
    return response.data;
  },

  /**
   * ดึงรายการแบบทดสอบในคอร์สเรียนที่ระบุ
   */
  async getClassroomQuizzes(classroomId) {
    const response = await api.get(`/classrooms/${classroomId}/quizzes`);
    return response.data;
  },

  /**
   * ดึงข้อมูลแบบทดสอบ
   * @param {string} quizId
   * @param {string} mode - 'manage' สำหรับผู้สอน/แอดมิน เพื่อดึงเฉลยและตัวเลือกครบถ้วน
   */
  async getQuiz(quizId, mode = "") {
    const config = mode ? { params: { mode } } : {};
    const response = await api.get(`/quizzes/${quizId}`, config);
    return response.data;
  },

  /**
   * สร้างแบบทดสอบใหม่
   */
  async createQuiz(data) {
    const response = await api.post("/quizzes", data);
    return response.data;
  },

  /**
   * แก้ไขข้อมูลแบบทดสอบ (ชื่อ, คำอธิบาย, เกณฑ์คะแนนผ่าน, จำนวนครั้ง)
   */
  async updateQuiz(quizId, data) {
    const response = await api.put(`/quizzes/${quizId}`, data);
    return response.data;
  },

  /**
   * ลบแบบทดสอบ
   */
  async deleteQuiz(quizId) {
    const response = await api.delete(`/quizzes/${quizId}`);
    return response.data;
  },

  /**
   * เพิ่มคำถามเข้าสู่แบบทดสอบ
   */
  async addQuestion(quizId, questionData) {
    const response = await api.post(`/quizzes/${quizId}/questions`, questionData);
    return response.data;
  },

  /**
   * แก้ไขคำถาม ตัวเลือก และเฉลย
   */
  async updateQuestion(quizId, questionId, questionData) {
    const response = await api.put(`/quizzes/${quizId}/questions/${questionId}`, questionData);
    return response.data;
  },

  /**
   * ลบคำถามออกจากแบบทดสอบ
   */
  async deleteQuestion(quizId, questionId) {
    const response = await api.delete(`/quizzes/${quizId}/questions/${questionId}`);
    return response.data;
  },

  /**
   * เริ่มทำแบบทดสอบ (สร้าง QuizAttempt)
   */
  async startAttempt(quizId) {
    const response = await api.post(`/quizzes/${quizId}/attempts`);
    return response.data;
  },

  /**
   * ส่งคำตอบและประมวลผลคะแนน
   */
  async submitQuiz(quizId, payload) {
    const response = await api.post(`/quizzes/${quizId}/submit`, payload);
    return response.data;
  },

  /**
   * ดึงผลการสอบล่าสุดหรือตาม attempt_id
   */
  async getResult(quizId, attemptId = null) {
    const params = attemptId ? { attempt_id: attemptId } : {};
    const response = await api.get(`/quizzes/${quizId}/result`, { params });
    return response.data;
  },

  /**
   * ดึงเฉลยคำตอบพร้อมคำอธิบาย
   */
  async getAnswerReview(quizId, attemptId = null) {
    const params = attemptId ? { attempt_id: attemptId } : {};
    const response = await api.get(`/quizzes/${quizId}/answer-review`, { params });
    return response.data;
  },

  /**
   * ดึงรายการประวัติการทำแบบทดสอบ
   */
  // Phase 2 (ผลการทดสอบ 1.4): ภาพรวม รายบุคคล และรายข้อ (GET /quizzes/:id/report) เฉพาะผู้สอน/ผู้ดูแล
  async getQuizReport(quizId) {
    const response = await api.get(`/quizzes/${quizId}/report`);
    return response.data;
  },

  // เฉลยของการทำครั้งที่ระบุ (GET /quizzes/:id/attempts/:attemptId/review)
  async getAttemptReview(quizId, attemptId) {
    const response = await api.get(`/quizzes/${quizId}/attempts/${attemptId}/review`);
    return response.data;
  },

  async getQuizAttempts(quizId) {
    const response = await api.get(`/quizzes/${quizId}/attempts`);
    return response.data;
  },
};

export default quizService;
