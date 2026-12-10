import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LuX, LuCircleCheck, LuCircleDashed, LuCircle, LuLock, LuLockOpen } from "react-icons/lu";
import classroomService from "../../../../services/classroomService";
import { notify } from "../../../../store/useToastStore";

const STATUS = {
  completed: { label: "เรียนจบแล้ว", cls: "bg-emerald-50 text-emerald-800 border-emerald-200", Icon: LuCircleCheck },
  in_progress: { label: "กำลังเรียน", cls: "bg-amber-50 text-amber-800 border-amber-200", Icon: LuCircleDashed },
  not_started: { label: "ยังไม่เรียน", cls: "bg-[#FAFAFA] text-[#6B7773] border-[#E5E9E7]", Icon: LuCircle },
};

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "-");

/**
 * LearnerProgressModal — ความก้าวหน้ารายคน (Phase 2 ข้อ 18, UAT-039)
 * สถานะรายบท + ประวัติการทำแบบทดสอบและแบบฝึกหัดทุกครั้ง
 * คอร์สที่บังคับสอบผ่าน: ผู้สอนกด "ปลดล็อกบทถัดไป" ให้ผู้เรียนที่ติดแบบทดสอบท้ายบทได้ (ยกเลิกได้)
 */
function LearnerProgressModal({ classroomId, learner, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [waiverTarget, setWaiverTarget] = useState(null); // บทที่กำลังกรอกเหตุผลปลดล็อก
  const [waiverReason, setWaiverReason] = useState("");
  const [busyLesson, setBusyLesson] = useState(null);

  const load = useCallback(() => {
    if (!learner) return () => {};
    let cancelled = false;
    classroomService
      .getLearnerProgress(classroomId, learner.user_id)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.response?.data?.message || "โหลดความก้าวหน้าของผู้เรียนไม่สำเร็จ กรุณาลองใหม่"));
    return () => {
      cancelled = true;
    };
  }, [classroomId, learner]);

  useEffect(() => {
    setData(null);
    setError("");
    setWaiverTarget(null);
    return load();
  }, [load]);

  const grantWaiver = async (lessonId) => {
    setBusyLesson(lessonId);
    try {
      const res = await classroomService.grantQuizWaiver(classroomId, learner.user_id, lessonId, waiverReason.trim());
      notify.success(res.message || "ปลดล็อกแล้ว");
      setWaiverTarget(null);
      setWaiverReason("");
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || "ปลดล็อกไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setBusyLesson(null);
    }
  };

  const revokeWaiver = async (lessonId) => {
    setBusyLesson(lessonId);
    try {
      const res = await classroomService.revokeQuizWaiver(classroomId, learner.user_id, lessonId);
      notify.success(res.message || "ยกเลิกการปลดล็อกแล้ว");
      load();
    } catch (err) {
      notify.error(err.response?.data?.message || "ยกเลิกไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setBusyLesson(null);
    }
  };

  if (!learner) return null;

  // render ที่ document.body: กันไม่ให้กล่องที่ครอบ (overflow / transform) บังหน้าต่างจนมองไม่เห็น
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E9E7] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#26332F]">{learner.name}</h2>
            <p className="text-xs text-[#6B7773]">{learner.email}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#6B7773] hover:bg-[#FAFAFA] cursor-pointer" aria-label="ปิด">
            <LuX className="h-5 w-5" />
          </button>
        </div>

        {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
        {!data && !error && <p className="text-sm text-[#6B7773]">กำลังโหลด...</p>}

        {data && (
          <>
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#26332F]">บทเรียน</h3>
                <span className="text-xs font-semibold text-[#004643]">
                  เรียนจบ {data.lessons_completed}/{data.lessons_total} บท ({data.progress_percent}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#E5E9E7]">
                <div className="h-full bg-[#004643]" style={{ width: `${data.progress_percent}%` }} />
              </div>
              <ul className="space-y-1.5">
                {data.lessons.map((l) => {
                  const st = STATUS[l.status] || STATUS.not_started;
                  const gate = l.quiz_gate;
                  // ติดแบบทดสอบท้ายบทนี้: เรียนจบบทแล้ว คอร์สบังคับสอบผ่าน แต่ยังไม่ผ่าน
                  const blockedByQuiz = gate?.required && !gate.all_passed && !gate.waived && l.status === "completed";
                  const busy = busyLesson === l.lesson_id;
                  return (
                    <li key={l.lesson_id} className="rounded-xl border border-[#E5E9E7] px-3 py-2 text-sm space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-[#26332F]">
                          {l.sequence_no ? `บทที่ ${l.sequence_no}: ` : ""}
                          {l.title}
                          {l.is_locked && (
                            <LuLock className="ml-1.5 inline h-3.5 w-3.5 text-gray-400" aria-label="ยังล็อกอยู่" />
                          )}
                        </span>
                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${st.cls}`}>
                          <st.Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          {st.label}
                        </span>
                      </div>

                      {gate?.required && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className={gate.all_passed ? "text-emerald-700" : gate.waived ? "text-indigo-700" : "text-amber-700"}>
                            แบบทดสอบท้ายบท: {gate.quizzes.map((q) => `${q.title} ${q.passed ? "✓ ผ่าน" : "ยังไม่ผ่าน"}`).join(", ")}
                            {gate.waived && !gate.all_passed && (
                              <>
                                {" "}· ปลดล็อกโดย {gate.waiver?.granted_by || "ผู้สอน"}
                                {gate.waiver?.reason ? ` (${gate.waiver.reason})` : ""}
                              </>
                            )}
                          </span>
                          {blockedByQuiz && waiverTarget !== l.lesson_id && (
                            <button
                              type="button"
                              onClick={() => {
                                setWaiverTarget(l.lesson_id);
                                setWaiverReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#ABD1C6] px-2.5 py-1 font-bold text-[#004643] hover:bg-[#ABD1C6]/20 cursor-pointer"
                            >
                              <LuLockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              ปลดล็อกบทถัดไปให้
                            </button>
                          )}
                          {gate.waived && !gate.all_passed && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => revokeWaiver(l.lesson_id)}
                              className="font-semibold text-rose-600 hover:underline disabled:opacity-50 cursor-pointer"
                            >
                              ยกเลิกการปลดล็อก
                            </button>
                          )}
                        </div>
                      )}

                      {waiverTarget === l.lesson_id && (
                        <div className="flex flex-col gap-2 rounded-lg bg-[#FAFAFA] p-2 sm:flex-row sm:items-center">
                          <input
                            type="text"
                            value={waiverReason}
                            maxLength={500}
                            onChange={(e) => setWaiverReason(e.target.value)}
                            placeholder="เหตุผล (ไม่บังคับ) เช่น สอบครบจำนวนครั้งแล้ว ขาดอีกไม่กี่คะแนน"
                            aria-label="เหตุผลที่ปลดล็อก"
                            className="flex-1 rounded-lg border border-[#E5E9E7] bg-white px-2.5 py-1.5 text-xs focus:border-[#004643] focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => grantWaiver(l.lesson_id)}
                              className="rounded-lg bg-[#004643] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#003835] disabled:opacity-50 cursor-pointer"
                            >
                              ยืนยันปลดล็อก
                            </button>
                            <button
                              type="button"
                              onClick={() => setWaiverTarget(null)}
                              className="rounded-lg border border-[#E5E9E7] px-3 py-1.5 text-xs font-semibold text-[#6B7773] hover:bg-white cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <AttemptSection
              title="แบบทดสอบ"
              items={data.quizzes}
              idKey="quiz_id"
              renderScore={(a) => (a.percentage == null ? "-" : `${a.percentage}% ${a.is_passed ? "(ผ่าน)" : "(ไม่ผ่าน)"}`)}
            />
            <AttemptSection
              title="แบบฝึกหัด"
              items={data.exercises}
              idKey="exercise_id"
              renderScore={(a, item) => (a.percentage == null ? "-" : `${a.score}/${item.total_score} (${a.percentage}%)`)}
            />
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

const ATTEMPT_STATUS = { completed: "ส่งแล้ว", submitted: "ส่งแล้ว", in_progress: "กำลังทำ", expired: "หมดเวลา", time_expired: "หมดเวลา" };

function AttemptSection({ title, items, idKey, renderScore }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-bold text-[#26332F]">{title}</h3>
      {items.map((item) => (
        <div key={item[idKey]} className="rounded-xl border border-[#E5E9E7] p-3 space-y-1.5">
          <p className="text-sm font-semibold text-[#26332F]">{item.title}</p>
          {item.attempts.length === 0 ? (
            <p className="text-xs text-[#6B7773]">ยังไม่ได้ทำ</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#6B7773]">
                  <th className="py-1 font-semibold">ครั้งที่</th>
                  <th className="py-1 font-semibold">ส่งเมื่อ</th>
                  <th className="py-1 font-semibold">สถานะ</th>
                  <th className="py-1 font-semibold text-right">คะแนน</th>
                </tr>
              </thead>
              <tbody>
                {item.attempts.map((a, i) => (
                  <tr key={a.attempt_id} className="border-t border-[#E5E9E7]/70">
                    <td className="py-1">{i + 1}</td>
                    <td className="py-1">{fmtDate(a.submitted_at)}</td>
                    <td className="py-1">{ATTEMPT_STATUS[a.status] || a.status}</td>
                    <td className="py-1 text-right font-mono">{renderScore(a, item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
    </section>
  );
}

export default LearnerProgressModal;
