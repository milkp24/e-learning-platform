import { Routes, Route, Navigate } from "react-router-dom";

// ProtectedRoute
import ProtectedRoute from "../../features/auth/components/ProtectedRoute";

// Layouts
import GuestLayout from "../../layouts/GuestLayout";
import StudentLayout from "../../layouts/StudentLayout";
import InstructorLayout from "../../layouts/InstructorLayout";
import AdminLayout from "../../layouts/AdminLayout";
import RoleAdaptiveLayout from "../../layouts/RoleAdaptiveLayout";

// Guest / Public / Auth Pages
import Home from "../../pages/guest/Home";
import Login from "../../pages/guest/Login";
import Register from "../../pages/guest/Register";
import ForgotPassword from "../../pages/guest/ForgotPassword";
import ResetPassword from "../../pages/guest/ResetPassword";

// Student Pages
import StudentHome from "../../pages/student/StudentHome";
import JournalView from "../../pages/student/Journal";

// Instructor Pages
import InstructorHome from "../../pages/instructor/InstructorHome";

// Admin Pages
import AdminLogin from "../../pages/admin/AdminLogin";
import AdminDashboard from "../../pages/admin/Dashboard";
import AdminUsers from "../../pages/admin/Users";
import AdminSchools from "../../pages/admin/AdminSchools";
import SchoolForm from "../../pages/admin/SchoolForm";
import AdminStaff from "../../pages/admin/Staff";
import AdminRoles from "../../pages/admin/Roles";
import AdminCourses from "../../pages/admin/Courses";
import AdminLessons from "../../pages/admin/Lessons";
import IoT101Redirect from "../../pages/shared/IoT101Redirect/IoT101Redirect";
import AdminQuizzes from "../../pages/admin/Quizzes";
import AdminMissions from "../../pages/admin/Missions";
import AdminSettings from "../../pages/admin/Settings";
import AdminSecurity from "../../pages/admin/Security";
import AdminReports from "../../pages/admin/Reports";
import AdminAuditLog from "../../pages/admin/AuditLog";
import QuizResults from "../../pages/admin/QuizResults";
import MyResults from "../../pages/student/MyResults";

// Shared Pages
import Dashboard from "../../pages/shared/Dashboard";
import Classrooms from "../../pages/shared/Classrooms";
import ClassroomDetail from "../../pages/shared/ClassroomDetail";
import LessonDetail from "../../pages/shared/LessonDetail";
import CourseContentManager from "../../pages/shared/CourseContentManager";
import CourseAccess from "../../pages/shared/CourseAccess";
import CourseProgress from "../../pages/shared/CourseProgress";
import CourseCreate from "../../pages/shared/CourseCreate";
import Profile from "../../pages/shared/Profile";
import InfoPage from "../../pages/shared/InfoPage";

// Phase 2: แบบทดสอบ (Module 8.2–8.4)
import TakeExam from "../../pages/student/Exam/TakeExam";

// Phase 2: แบบฝึกหัด (Module 8.1)
import TakeExercise from "../../pages/student/Exercise/TakeExercise";
import ManageExercises from "../../pages/admin/Exercises/ManageExercises";
// key แยก new/edit: ให้ ExerciseBuilder เริ่มใหม่เมื่อสลับจากหน้าแก้ไขไปหน้าสร้าง (UAT-001-01)
import ExerciseBuilder from "../../pages/admin/Exercises/ExerciseBuilder";

/**
 * AppRoutes Component
 * Centralized declarative routing table for the application.
 * Manages role-based layouts and protected route wrappers.
 */
function AppRoutes() {
  return (
    <Routes>
      {/* 1. Public Guest Route (GuestLayout) */}
      <Route element={<GuestLayout />}>
        <Route path="/" element={<Home />} />
      </Route>

      {/* Standalone Auth Pages */}
      <Route path="/login" element={<Login />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* 2. Student Routes (StudentLayout) */}
      <Route element={<ProtectedRoute allowedRoles={["student", "admin", "super_admin"]} />}>
        <Route element={<StudentLayout />}>
          <Route path="/student/home" element={<StudentHome />} />
          <Route path="/journals" element={<JournalView />} />
        </Route>
      </Route>

      {/* 3. Instructor Routes (InstructorLayout) */}
      <Route element={<ProtectedRoute allowedRoles={["instructor", "admin", "super_admin"]} />}>
        <Route element={<InstructorLayout />}>
          <Route path="/instructor/home" element={<InstructorHome />} />
          <Route path="/instructor/quizzes" element={<AdminQuizzes />} />
          <Route path="/instructor/quiz-results" element={<QuizResults />} />
          <Route path="/instructor/exercises" element={<ManageExercises />} />
          <Route path="/instructor/exercises/new" element={<ExerciseBuilder key="new" />} />
          <Route path="/instructor/exercises/:exerciseId/edit" element={<ExerciseBuilder key="edit" />} />
        </Route>
      </Route>

      {/* 4. Super Admin Exclusive Routes (AdminLayout) */}
      <Route element={<ProtectedRoute allowedRoles={["super_admin"]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/staff" element={<AdminStaff />} />
          <Route path="/admin/roles" element={<AdminRoles />} />
          <Route path="/admin/security" element={<AdminSecurity />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin/audit-logs" element={<AdminAuditLog />} />
        </Route>
      </Route>

      {/* 5. Admin + Super Admin Shared Operational Routes (AdminLayout) */}
      <Route element={<ProtectedRoute allowedRoles={["admin", "super_admin"]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/home" element={<AdminDashboard />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/schools" element={<AdminSchools />} />
          <Route path="/admin/schools/new" element={<SchoolForm />} />
          <Route path="/admin/schools/:schoolId/edit" element={<SchoolForm />} />
          <Route path="/admin/courses" element={<AdminCourses />} />
          <Route
            path="/admin/courses/:classroomId/manage"
            element={<CourseContentManager />}
          />
          <Route path="/admin/lessons" element={<AdminLessons />} />
          <Route path="/admin/quizzes" element={<AdminQuizzes />} />
          <Route path="/admin/quiz-results" element={<QuizResults />} />
          <Route path="/admin/exercises" element={<ManageExercises />} />
          <Route path="/admin/exercises/new" element={<ExerciseBuilder key="new" />} />
          <Route path="/admin/exercises/:exerciseId/edit" element={<ExerciseBuilder key="edit" />} />
          <Route path="/admin/missions" element={<AdminMissions />} />
          <Route path="/admin/reports" element={<AdminReports />} />
        </Route>
      </Route>

      {/* 5. Role-based Redirect Proxy Route */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
      </Route>

      {/* 6. Public & Shared Course Discovery Routes (RoleAdaptiveLayout) */}
      <Route element={<RoleAdaptiveLayout />}>
        <Route path="/classrooms" element={<Classrooms />} />
        {/* Phase 2 ข้อ 5: URL เดิมของ IoT 101 (Mock) พาไปคอร์สจริง */}
        <Route path="/classrooms/iot-101" element={<IoT101Redirect />} />
        <Route path="/classrooms/iot-101/*" element={<IoT101Redirect />} />
        <Route path="/classrooms/:id" element={<ClassroomDetail />} />
        <Route path="/courses/:id" element={<ClassroomDetail />} />
        <Route path="/about" element={<InfoPage page="about" />} />
        <Route path="/privacy" element={<InfoPage page="privacy" />} />
        <Route path="/terms" element={<InfoPage page="terms" />} />
        <Route path="/help" element={<InfoPage page="help" />} />
      </Route>

      {/* 7. Protected Learning & Management Routes (Strictly Authenticated) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleAdaptiveLayout />}>
          <Route
            path="/classrooms/:classroomId/manage"
            element={<CourseContentManager />}
          />
          <Route
            path="/classrooms/:classroomId/access"
            element={<CourseAccess />}
          />
          <Route
            path="/classrooms/:classroomId/progress"
            element={<CourseProgress />}
          />
          <Route path="/classrooms/new" element={<CourseCreate />} />
          <Route
            path="/classrooms/:classroomId/lessons/:lessonId"
            element={<LessonDetail />}
          />
          <Route
            path="/classrooms/:classroomId/quizzes/:quizId"
            element={<TakeExam />}
          />
          <Route path="/quizzes/:quizId" element={<TakeExam />} />
          <Route
            path="/classrooms/:classroomId/exercises/:exerciseId"
            element={<TakeExercise />}
          />
          <Route path="/exercises/:exerciseId" element={<TakeExercise />} />
          <Route path="/my-results" element={<MyResults />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      {/* Fallback 404 Route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppRoutes;
