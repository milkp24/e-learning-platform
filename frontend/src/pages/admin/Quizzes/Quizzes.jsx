import { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import QuizzesHeader from "./components/QuizzesHeader";
import QuizzesMetricsSection from "./components/QuizzesMetricsSection";
import QuizzesFilters from "./components/QuizzesFilters";
import QuizzesTable from "./components/QuizzesTable";
import CreateQuizModal from "./components/CreateQuizModal";
import EditQuizModal from "./components/EditQuizModal";
import ManageQuestionsModal from "./components/ManageQuestionsModal";
import QuizAttemptsModal from "./components/QuizAttemptsModal";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import quizService from "../../../features/quizzes/services/quizService";
import { classroomService } from "../../../services/classroomService";
import { notify } from "../../../store/useToastStore";

/**
 * Quizzes Page Component (Quiz & Assessment Management)
 * รองรับการจัดการข้อสอบสำหรับผู้สอน (Instructor) และแอดมิน (Admin)
 * เชื่อมต่อกับ Backend API จริง (Module 8 & Examination Engine)
 * Follows the Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function Quizzes() {
  const navigate = useNavigate();
  const resultsBase = useLocation().pathname.startsWith("/admin") ? "/admin/quiz-results" : "/instructor/quiz-results";
  const [quizzes, setQuizzes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [editingQuiz, setEditingQuiz] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const [deletingQuiz, setDeletingQuiz] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [manageQuestionsQuiz, setManageQuestionsQuiz] = useState(null);
  const [viewAttemptsQuiz, setViewAttemptsQuiz] = useState(null);

  // ดึงรายการแบบทดสอบและคอร์สเรียนทั้งหมด
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizData, classroomData] = await Promise.all([
        quizService.getQuizzes(),
        classroomService.getClassrooms().catch(() => ({ classrooms: [] })),
      ]);
      setQuizzes(quizData.quizzes || []);
      // แสดงเฉพาะคอร์สที่ผู้ใช้จัดการได้ (อาจารย์เห็นเฉพาะคอร์สของตัวเอง)
      setCourses((classroomData.classrooms || []).filter((c) => c.can_manage));
    } catch (err) {
      setError(err.response?.data?.message || "ไม่สามารถโหลดข้อมูลแบบทดสอบได้");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // กรองตามการค้นหา
  const filteredQuizzes = quizzes.filter((q) => {
    const term = search.trim().toLowerCase();
    const text = `${q.title || ""} ${q.course_title || ""} ${q.lesson_title || ""}`.toLowerCase();
    if (term && !text.includes(term)) return false;
    if (courseFilter !== "all" && q.course_id !== courseFilter) return false;
    if (availabilityFilter !== "all" && (q.condition?.availability || "open") !== availabilityFilter) return false;
    return true;
  });

  // คำนวณสถิติภาพรวม
  const totalQuizzes = quizzes.length;
  const totalQuestions = quizzes.reduce((acc, q) => acc + (q.questions_count || 0), 0);
  const avgPassingScore =
    quizzes.length > 0
      ? quizzes.reduce((acc, q) => acc + Number(q.condition?.passing_score ?? 70), 0) / quizzes.length
      : null;
  const totalSubmissions = quizzes.reduce((acc, q) => acc + (q.stats?.submissions || 0), 0);
  // นับผู้เรียนแบบไม่ซ้ำคน: คนเดียวทำหลายชุดนับเป็น 1 คน
  // ผ่าน = ผ่านอย่างน้อย 1 ชุด (ข้อมูลรุ่นเก่าที่ไม่มีรายชื่อ ใช้ผลรวมรายชุดแทน)
  const uniqueCount = (key, fallbackKey) => {
    if (quizzes.every((q) => !q.stats || Array.isArray(q.stats[key]))) {
      return new Set(quizzes.flatMap((q) => q.stats?.[key] || [])).size;
    }
    return quizzes.reduce((acc, q) => acc + (q.stats?.[fallbackKey] || 0), 0);
  };
  const totalLearners = uniqueCount("learner_ids", "learners");
  const totalPassed = uniqueCount("passed_user_ids", "passed");
  const activeCoursesCount = new Set(quizzes.map((q) => q.course_id).filter(Boolean)).size;

  // 1. สร้างแบบทดสอบ
  const handleCreateQuiz = async (formData) => {
    setIsCreating(true);
    try {
      await quizService.createQuiz(formData);
      setIsCreateModalOpen(false);
      await loadData();
    } catch (err) {
      notify.error(err.response?.data?.message || "สร้างแบบทดสอบไม่สำเร็จ");
    } finally {
      setIsCreating(false);
    }
  };

  // 2. แก้ไขแบบทดสอบ
  const handleEditQuiz = async (formData) => {
    if (!editingQuiz) return;
    setIsUpdating(true);
    try {
      await quizService.updateQuiz(editingQuiz.quiz_id, formData);
      setEditingQuiz(null);
      await loadData();
    } catch (err) {
      notify.error(err.response?.data?.message || "แก้ไขแบบทดสอบไม่สำเร็จ");
    } finally {
      setIsUpdating(false);
    }
  };

  // 3. ลบแบบทดสอบ
  const handleDeleteQuiz = async () => {
    if (!deletingQuiz) return;
    setIsDeleting(true);
    try {
      await quizService.deleteQuiz(deletingQuiz.quiz_id);
      setDeletingQuiz(null);
      await loadData();
    } catch (err) {
      notify.error(err.response?.data?.message || "ลบแบบทดสอบไม่สำเร็จ");
    } finally {
      setIsDeleting(false);
    }
  };

  // 4. นำทางไปยังหน้าทำแบบทดสอบ
  const handleTakeQuiz = (quiz) => {
    const qId = quiz.quiz_id || quiz.id;
    navigate(`/quizzes/${qId}`);
  };

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <QuizzesHeader onCreateQuiz={() => setIsCreateModalOpen(true)} />

      {/* 2. Overview Metrics */}
      <QuizzesMetricsSection
        totalQuizzes={totalQuizzes}
        totalQuestions={totalQuestions}
        avgPassingScore={avgPassingScore}
        activeCoursesCount={activeCoursesCount}
        totalSubmissions={totalSubmissions}
        totalPassed={totalPassed}
        totalLearners={totalLearners}
        unavailable={!loading && Boolean(error)}
      />

      {/* 3. Search Bar */}
      <QuizzesFilters
        search={search}
        onSearchChange={setSearch}
        courses={courses}
        courseId={courseFilter}
        onCourseChange={setCourseFilter}
        availability={availabilityFilter}
        onAvailabilityChange={setAvailabilityFilter}
      />

      {/* Error Alert */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* 4. Quizzes Table */}
      {loading ? (
        <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-12 text-center text-sm font-semibold text-[#6B7773]">
          กำลังโหลดข้อมูลแบบทดสอบ...
        </div>
      ) : (
        <QuizzesTable
          quizzes={filteredQuizzes}
          onManageQuestions={(q) => setManageQuestionsQuiz(q)}
          onEditQuiz={(q) => setEditingQuiz(q)}
          onDeleteQuiz={(q) => setDeletingQuiz(q)}
          onViewAttempts={(q) => setViewAttemptsQuiz(q)}
          onViewResults={(q) => navigate(`${resultsBase}?quiz=${q.quiz_id}`)}
          onTakeQuiz={handleTakeQuiz}
        />
      )}

      {/* Create Quiz Modal */}
      <CreateQuizModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        courses={courses}
        onSubmit={handleCreateQuiz}
        loading={isCreating}
      />

      {/* Edit Quiz Modal */}
      <EditQuizModal
        isOpen={Boolean(editingQuiz)}
        onClose={() => setEditingQuiz(null)}
        quiz={editingQuiz}
        onSubmit={handleEditQuiz}
        loading={isUpdating}
      />

      {/* Manage Questions Modal */}
      <ManageQuestionsModal
        isOpen={Boolean(manageQuestionsQuiz)}
        onClose={() => setManageQuestionsQuiz(null)}
        quiz={manageQuestionsQuiz}
        onQuestionsUpdated={loadData}
      />

      {/* Quiz Attempts Modal */}
      <QuizAttemptsModal
        isOpen={Boolean(viewAttemptsQuiz)}
        onClose={() => setViewAttemptsQuiz(null)}
        quiz={viewAttemptsQuiz}
      />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingQuiz)}
        onClose={() => setDeletingQuiz(null)}
        onConfirm={handleDeleteQuiz}
        title="ยืนยันการลบแบบทดสอบ"
        message={`ต้องการลบแบบทดสอบ "${deletingQuiz?.title}" ใช่หรือไม่? ข้อสอบและประวัติการทำทั้งหมดของแบบทดสอบนี้จะถูกลบอย่างถาวร`}
        requireText={deletingQuiz?.title || ""}
        loading={isDeleting}
        confirmText="ยืนยันการลบ"
        cancelText="ยกเลิก"
        isDestructive={true}
      />
    </div>
  );
}

export default Quizzes;
