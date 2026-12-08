import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import {
  LuCircleCheck as LuCheckCircle2,
  LuLayers,
  LuFileText,
  LuCode,
  LuSquareCheck as LuCheckSquare,
} from "react-icons/lu";
import { LuTriangleAlert as LuAlertTriangle } from "react-icons/lu";
import exerciseService from "../../../features/exercises/services/exerciseService";
import classroomService from "../../../services/classroomService";
import ExerciseBuilderHeader from "../../../features/exercises/components/builder/ExerciseBuilderHeader";
import ExerciseScoreCallout from "../../../features/exercises/components/builder/ExerciseScoreCallout";
import ExerciseSettingsTab from "../../../features/exercises/components/builder/ExerciseSettingsTab";
import ExerciseContentsTab from "../../../features/exercises/components/builder/ExerciseContentsTab";
import ExerciseActivitiesTab from "../../../features/exercises/components/builder/ExerciseActivitiesTab";
import ExerciseChecklistsTab from "../../../features/exercises/components/builder/ExerciseChecklistsTab";

/**
 * ExerciseBuilder Component (PHASE 2.9 & PHASE 2.10)
 * ระบบสร้างและแก้ไขแบบฝึกหัดสำหรับผู้สอนและผู้ดูแลระบบ
 * รองรับการตั้งค่า Exercise, Content, Activities, Checklist และคำนวณคะแนน Real-time
 * Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ExerciseBuilder({ exerciseId: propExerciseId, onSaveSuccess, onCancel }) {
  const params = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const activeExerciseId = propExerciseId || params.exerciseId;
  const isEditMode = Boolean(activeExerciseId);

  // Active Tab: "settings" | "contents" | "activities" | "checklists"
  const [activeTab, setActiveTab] = useState("settings");

  // Form State: Settings
  const queryParams = new URLSearchParams(location.search);
  const [lessonId, setLessonId] = useState(queryParams.get("lesson_id") || "");
  // สร้างจากหน้าบทเรียน: บันทึกหรือยกเลิกแล้วพากลับไปหน้าเดิม (รับเฉพาะ path ภายในเว็บ)
  const rawReturnTo = queryParams.get("return_to") || "";
  const returnTo = rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//") ? rawReturnTo : "";
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [exerciseType, setExerciseType] = useState("practice");
  // โหมดการทำ: assessment (ค่าเริ่มต้น) = ไม่มีปุ่มตรวจคำตอบก่อนส่ง / practice = ตรวจคำตอบระหว่างทำได้
  const [mode, setMode] = useState("assessment");
  const [totalScore, setTotalScore] = useState(100);
  const [xpReward, setXpReward] = useState(50);
  const [timeLimit, setTimeLimit] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState("");
  const [status, setStatus] = useState("published");

  // Sub-items Lists
  const [contents, setContents] = useState([]);
  const [activities, setActivities] = useState([]);
  const [checklists, setChecklists] = useState([]);

  // Data helpers
  const [lessonsList, setLessonsList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Sub-item Modals / Inlines
  const [editingContentItem, setEditingContentItem] = useState(null);
  const [editingActivityItem, setEditingActivityItem] = useState(null);
  const [editingChecklistItem, setEditingChecklistItem] = useState(null);

  // โหลดรายการคอร์สและบทเรียนเพื่อให้เลือก Lesson ได้
  useEffect(() => {
    const fetchLessons = async () => {
      try {
        const cRes = await classroomService.getClassrooms();
        // แสดงเฉพาะบทเรียนในคอร์สที่ผู้ใช้จัดการได้ (อาจารย์เห็นเฉพาะคอร์สของตัวเอง)
        const rooms = (cRes.classrooms || []).filter((r) => r.can_manage && r.classroom_id);
        const allLessons = [];
        const results = await Promise.all(
          rooms.map((r) =>
            classroomService
              .getLessons(r.classroom_id)
              .then((d) => ({ room: r, lessons: d.lessons || [] }))
              .catch(() => ({ room: r, lessons: [] }))
          )
        );
        results.forEach(({ room, lessons }) => {
          lessons.forEach((l) => {
            allLessons.push({
              lesson_id: l.lesson_id,
              title: `${room.title} - ${l.sequence_no ? `บทที่ ${l.sequence_no}: ` : ""}${l.title}`,
            });
          });
        });
        setLessonsList(allLessons);
      } catch {
        // Ignored
      }
    };
    fetchLessons();
  }, []);

  // ซิงก์ lesson_id จาก URL query param หากเป็นการสร้างใหม่
  useEffect(() => {
    if (!isEditMode) {
      const qLessonId = new URLSearchParams(location.search).get("lesson_id");
      if (qLessonId) {
        setLessonId(qLessonId);
      }
    }
  }, [location.search, isEditMode]);

  // โหลดข้อมูลแบบฝึกหัดเมื่ออยู่ใน Edit Mode
  useEffect(() => {
    if (!activeExerciseId) return;

    const loadExercise = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await exerciseService.getExercise(activeExerciseId, "manage");
        const ex = res.exercise || res;

        setLessonId(ex.lesson_id || "");
        setTitle(ex.title || "");
        setInstructions(ex.instructions || "");
        setExerciseType(ex.exercise_type || "practice");
        setMode(ex.mode === "practice" ? "practice" : "assessment");
        setTotalScore(Number(ex.total_score) || 100);
        setXpReward(Number(ex.xp_reward) || 50);
        setTimeLimit(Number(ex.time_limit) || 0);
        setMaxAttempts(ex.max_attempts !== null && ex.max_attempts !== undefined ? String(ex.max_attempts) : "");
        setStatus(ex.status || "published");

        setContents(ex.contents_data || []);
        setActivities(ex.activities_data || []);
        setChecklists(ex.checklists_data || []);
      } catch (err) {
        setError(err.response?.data?.message || "ไม่สามารถโหลดข้อมูลแบบฝึกหัดได้");
      } finally {
        setLoading(false);
      }
    };

    loadExercise();
  }, [activeExerciseId]);

  // PHASE 2.10: Real-time Score Validation
  const activityScoresSum = useMemo(() => {
    return activities.reduce((sum, a) => sum + (Number(a.score) || 0), 0);
  }, [activities]);

  const checklistScoresSum = useMemo(() => {
    return checklists.reduce((sum, c) => sum + (Number(c.score) || 0), 0);
  }, [checklists]);

  const computedTotalScore = activityScoresSum + checklistScoresSum;
  const isScoreMatched = Math.abs(computedTotalScore - Number(totalScore)) < 0.01;

  // บันทึกแบบฝึกหัด (สร้างหรือแก้ไข)
  const handleSave = async (e) => {
    e?.preventDefault();
    if (!title.trim()) {
      setError("กรุณาระบุชื่อแบบฝึกหัด (Title)");
      setActiveTab("settings");
      return;
    }
    if (!lessonId.trim()) {
      setError("กรุณาเลือกหรือระบุ Lesson ID");
      setActiveTab("settings");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    const payload = {
      lesson_id: lessonId,
      title: title.trim(),
      instructions: instructions.trim(),
      exercise_type: exerciseType,
      mode,
      total_score: Number(totalScore),
      xp_reward: Number(xpReward),
      time_limit: Number(timeLimit),
      max_attempts: maxAttempts.trim() ? Number(maxAttempts) : null,
      status: status,
      contents_data: contents,
      activities_data: activities,
      checklists_data: checklists,
    };

    try {
      let savedResult;
      if (isEditMode) {
        savedResult = await exerciseService.updateExercise(activeExerciseId, payload);
      } else {
        savedResult = await exerciseService.createExercise(payload);
      }

      setSuccessMsg("บันทึกแบบฝึกหัดสำเร็จเรียบร้อยแล้ว");
      if (onSaveSuccess) {
        onSaveSuccess(savedResult.exercise || savedResult);
      } else {
        setTimeout(() => {
          navigate(returnTo || (location.pathname.startsWith("/admin") ? "/admin/exercises" : "/instructor/exercises"));
        }, 1200);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "บันทึกแบบฝึกหัดไม่สำเร็จ กรุณาตรวจสอบข้อมูลอีกครั้ง"
      );
    } finally {
      setSaving(false);
    }
  };

  // Helper สำหรับจัดการ Contents
  const handleSaveContentItem = (item) => {
    if (editingContentItem?.index !== undefined && editingContentItem.index !== null) {
      // แก้ไขอันเดิม
      const updated = [...contents];
      updated[editingContentItem.index] = item;
      setContents(updated);
    } else {
      // เพิ่มใหม่
      setContents([...contents, { ...item, id: item.id || `cnt_${Date.now()}` }]);
    }
    setEditingContentItem(null);
  };

  const handleDeleteContent = (idx) => {
    setContents(contents.filter((_, i) => i !== idx));
  };

  // Helper สำหรับจัดการ Activities
  const handleSaveActivityItem = (item) => {
    if (editingActivityItem?.index !== undefined && editingActivityItem.index !== null) {
      const updated = [...activities];
      updated[editingActivityItem.index] = item;
      setActivities(updated);
    } else {
      setActivities([...activities, { ...item, id: item.id || `act_${Date.now()}` }]);
    }
    setEditingActivityItem(null);
  };

  const handleDeleteActivity = (idx) => {
    setActivities(activities.filter((_, i) => i !== idx));
  };

  // Helper สำหรับจัดการ Checklists
  const handleSaveChecklistItem = (item) => {
    if (editingChecklistItem?.index !== undefined && editingChecklistItem.index !== null) {
      const updated = [...checklists];
      updated[editingChecklistItem.index] = item;
      setChecklists(updated);
    } else {
      setChecklists([...checklists, { ...item, id: item.id || `chk_${Date.now()}` }]);
    }
    setEditingChecklistItem(null);
  };

  const handleDeleteChecklist = (idx) => {
    setChecklists(checklists.filter((_, i) => i !== idx));
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#ABD1C6] border-t-[#26332F]" />
        <p className="text-xs sm:text-sm font-semibold text-[#6B7773]">
          กำลังโหลดตัวสร้างแบบฝึกหัด...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 font-sans text-[#26332F]">
      {/* Top Header */}
      <ExerciseBuilderHeader
        isEditMode={isEditMode}
        saving={saving}
        onSave={handleSave}
        onCancel={onCancel || (() => (returnTo ? navigate(returnTo) : navigate(-1)))}
      />

      {/* Notifications */}
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs sm:text-sm text-rose-800 flex items-start gap-3">
          <LuAlertTriangle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <span className="font-bold">เกิดข้อผิดพลาด: </span>
            <span>{error}</span>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-xs sm:text-sm text-emerald-800 flex items-start gap-3">
          <LuCheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
          <div>
            <span className="font-bold">สำเร็จ: </span>
            <span>{successMsg}</span>
          </div>
        </div>
      )}

      {/* PHASE 2.10: Real-time Score Validation Callout */}
      <ExerciseScoreCallout
        isScoreMatched={isScoreMatched}
        activityScoresSum={activityScoresSum}
        checklistScoresSum={checklistScoresSum}
        computedTotalScore={computedTotalScore}
        totalScore={totalScore}
      />

      {/* Builder Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E9E7] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeTab === "settings"
              ? "bg-[#26332F] text-white shadow-2xs"
              : "bg-white border border-[#E5E9E7] text-[#6B7773] hover:text-[#26332F]"
          }`}
        >
          <LuLayers className="h-4 w-4" />
          <span>การตั้งค่าพื้นฐาน</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("contents")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeTab === "contents"
              ? "bg-[#26332F] text-white shadow-2xs"
              : "bg-white border border-[#E5E9E7] text-[#6B7773] hover:text-[#26332F]"
          }`}
        >
          <LuFileText className="h-4 w-4" />
          <span>เนื้อหาและคู่มือ ({contents.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("activities")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeTab === "activities"
              ? "bg-[#26332F] text-white shadow-2xs"
              : "bg-white border border-[#E5E9E7] text-[#6B7773] hover:text-[#26332F]"
          }`}
        >
          <LuCode className="h-4 w-4" />
          <span>กิจกรรมเชิงโต้ตอบ ({activities.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("checklists")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeTab === "checklists"
              ? "bg-[#26332F] text-white shadow-2xs"
              : "bg-white border border-[#E5E9E7] text-[#6B7773] hover:text-[#26332F]"
          }`}
        >
          <LuCheckSquare className="h-4 w-4" />
          <span>รายการตรวจสอบ ({checklists.length})</span>
        </button>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* TAB 1: Exercise Settings */}
      {/* ----------------------------------------------------------------- */}
      {activeTab === "settings" && (
        <ExerciseSettingsTab
          title={title}
          setTitle={setTitle}
          lessonId={lessonId}
          setLessonId={setLessonId}
          exerciseType={exerciseType}
          mode={mode}
          setMode={setMode}
          setExerciseType={setExerciseType}
          totalScore={totalScore}
          setTotalScore={setTotalScore}
          xpReward={xpReward}
          setXpReward={setXpReward}
          timeLimit={timeLimit}
          setTimeLimit={setTimeLimit}
          maxAttempts={maxAttempts}
          setMaxAttempts={setMaxAttempts}
          status={status}
          setStatus={setStatus}
          instructions={instructions}
          setInstructions={setInstructions}
          lessonsList={lessonsList}
        />
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 2: Contents List & Editor */}
      {/* ----------------------------------------------------------------- */}
      {activeTab === "contents" && (
        <ExerciseContentsTab
          contents={contents}
          editingContentItem={editingContentItem}
          setEditingContentItem={setEditingContentItem}
          onSaveItem={handleSaveContentItem}
          onDeleteItem={handleDeleteContent}
        />
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 3: Activities List & Editor */}
      {/* ----------------------------------------------------------------- */}
      {activeTab === "activities" && (
        <ExerciseActivitiesTab
          activities={activities}
          editingActivityItem={editingActivityItem}
          setEditingActivityItem={setEditingActivityItem}
          onSaveItem={handleSaveActivityItem}
          onDeleteItem={handleDeleteActivity}
        />
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 4: Checklist List & Editor */}
      {/* ----------------------------------------------------------------- */}
      {activeTab === "checklists" && (
        <ExerciseChecklistsTab
          checklists={checklists}
          editingChecklistItem={editingChecklistItem}
          setEditingChecklistItem={setEditingChecklistItem}
          onSaveItem={handleSaveChecklistItem}
          onDeleteItem={handleDeleteChecklist}
        />
      )}
    </div>
  );
}

export default ExerciseBuilder;
