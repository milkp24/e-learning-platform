import api from "../../../services/api";

/**
 * exerciseService.js
 * บริการเชื่อมต่อ API สำหรับระบบแบบฝึกหัดเชิงโต้ตอบ (Interactive Exercise System - Module 8.1)
 * เชื่อมต่อกับ Backend RESTful API: /api/v1/exercises
 * ปฏิบัติตาม Axios convention กลางของโปรเจกต์
 */
const exerciseService = {
  /**
   * ดึงรายการแบบฝึกหัดทั้งหมด หรือกรองตาม lesson_id หรือ classroom_id
   * @param {Object} params - { lesson_id, classroom_id }
   */
  async getExercises(params = {}) {
    const response = await api.get("/exercises", { params });
    return response.data;
  },

  /**
   * ดึงรายละเอียดแบบฝึกหัด
   * @param {string} exerciseId
   * @param {string} mode - 'manage' สำหรับผู้สอน/แอดมิน เพื่อดึงเฉลยครบถ้วน
   */
  async getExercise(exerciseId, mode = "") {
    const config = mode ? { params: { mode } } : {};
    const response = await api.get(`/exercises/${exerciseId}`, config);
    return response.data;
  },

  /**
   * สร้างแบบฝึกหัดใหม่
   * @param {Object} data - { title, instructions, total_score, xp_reward, time_limit, max_attempts, lesson_id, status }
   */
  async createExercise(data) {
    const response = await api.post("/exercises", data);
    return response.data;
  },

  /**
   * แก้ไขข้อมูลแบบฝึกหัด
   * @param {string} exerciseId
   * @param {Object} data
   */
  async updateExercise(exerciseId, data) {
    const response = await api.put(`/exercises/${exerciseId}`, data);
    return response.data;
  },

  /**
   * ลบแบบฝึกหัด
   * @param {string} exerciseId
   */
  async deleteExercise(exerciseId) {
    const response = await api.delete(`/exercises/${exerciseId}`);
    return response.data;
  },

  // -------------------------------------------------------------------------
  // Content Sub-resource Endpoints
  // -------------------------------------------------------------------------

  /**
   * เพิ่มเนื้อหาในแบบฝึกหัด (text, image, video, code, code_example)
   * @param {string} exerciseId
   * @param {Object} contentData - { type, title, caption, content_data, language, order }
   */
  async addContent(exerciseId, contentData) {
    const response = await api.post(`/exercises/${exerciseId}/contents`, contentData);
    return response.data;
  },

  /**
   * แก้ไขเนื้อหาในแบบฝึกหัด
   * @param {string} exerciseId
   * @param {string} contentId
   * @param {Object} contentData
   */
  async updateContent(exerciseId, contentId, contentData) {
    const response = await api.put(`/exercises/${exerciseId}/contents/${contentId}`, contentData);
    return response.data;
  },

  /**
   * ลบเนื้อหาออกจากแบบฝึกหัด
   * @param {string} exerciseId
   * @param {string} contentId
   */
  async deleteContent(exerciseId, contentId) {
    const response = await api.delete(`/exercises/${exerciseId}/contents/${contentId}`);
    return response.data;
  },

  // -------------------------------------------------------------------------
  // Activity Sub-resource Endpoints
  // -------------------------------------------------------------------------

  /**
   * เพิ่มกิจกรรมในแบบฝึกหัด (fill_code, debug_code, mission)
   * @param {string} exerciseId
   * @param {Object} activityData
   */
  async addActivity(exerciseId, activityData) {
    const response = await api.post(`/exercises/${exerciseId}/activities`, activityData);
    return response.data;
  },

  /**
   * แก้ไขกิจกรรมในแบบฝึกหัด
   * @param {string} exerciseId
   * @param {string} activityId
   * @param {Object} activityData
   */
  async updateActivity(exerciseId, activityId, activityData) {
    const response = await api.put(`/exercises/${exerciseId}/activities/${activityId}`, activityData);
    return response.data;
  },

  /**
   * ลบกิจกรรมออกจากแบบฝึกหัด
   * @param {string} exerciseId
   * @param {string} activityId
   */
  async deleteActivity(exerciseId, activityId) {
    const response = await api.delete(`/exercises/${exerciseId}/activities/${activityId}`);
    return response.data;
  },

  // -------------------------------------------------------------------------
  // Checklist Sub-resource Endpoints
  // -------------------------------------------------------------------------

  /**
   * เพิ่มรายการ Checklist
   * @param {string} exerciseId
   * @param {Object} checklistData - { title, description, score, order, required, activity_id }
   */
  async addChecklist(exerciseId, checklistData) {
    const response = await api.post(`/exercises/${exerciseId}/checklists`, checklistData);
    return response.data;
  },

  /**
   * แก้ไขรายการ Checklist
   * @param {string} exerciseId
   * @param {string} checklistId
   * @param {Object} checklistData
   */
  async updateChecklist(exerciseId, checklistId, checklistData) {
    const response = await api.put(`/exercises/${exerciseId}/checklists/${checklistId}`, checklistData);
    return response.data;
  },

  /**
   * ลบรายการ Checklist
   * @param {string} exerciseId
   * @param {string} checklistId
   */
  async deleteChecklist(exerciseId, checklistId) {
    const response = await api.delete(`/exercises/${exerciseId}/checklists/${checklistId}`);
    return response.data;
  },

  // -------------------------------------------------------------------------
  // Student Attempt & Evaluation Endpoints
  // -------------------------------------------------------------------------

  /**
   * เริ่มทำแบบฝึกหัด (สร้างหรือ resume ExerciseAttempt)
   * @param {string} exerciseId
   */
  async startAttempt(exerciseId) {
    const response = await api.post(`/exercises/${exerciseId}/start`);
    return response.data;
  },

  /**
   * ตรวจคำตอบกิจกรรม Fill Code ทีละข้อระหว่างทำ (Backend ตรวจกับเฉลยจริง ไม่ส่งเฉลยกลับ)
   * @returns {Promise<{activity_id: string, answer: string, is_correct: boolean}>}
   */
  async checkActivityAnswer(exerciseId, activityId, answer) {
    const response = await api.post(`/exercises/${exerciseId}/activities/${activityId}/check`, { answer });
    return response.data;
  },

  /**
   * ส่งคำตอบและประเมินผลคะแนน
   * @param {string} exerciseId
   * @param {Object} payload - { attempt_id, answers: { [act_id]: string }, checklists: [checklist_id] }
   */
  async submitAttempt(exerciseId, payload) {
    const response = await api.post(`/exercises/${exerciseId}/submit`, payload);
    return response.data;
  },

  /**
   * ดึงผลคะแนนการทำแบบฝึกหัดล่าสุดของผู้เรียน
   * @param {string} exerciseId
   */
  async getResult(exerciseId) {
    const response = await api.get(`/exercises/${exerciseId}/result`);
    return response.data;
  },

  /**
   * ดึงประวัติการทำแบบฝึกหัดทั้งหมดของผู้เรียน
   * @param {string} exerciseId
   */
  async getAttempts(exerciseId) {
    const response = await api.get(`/exercises/${exerciseId}/attempts`);
    return response.data;
  },
};

export default exerciseService;
