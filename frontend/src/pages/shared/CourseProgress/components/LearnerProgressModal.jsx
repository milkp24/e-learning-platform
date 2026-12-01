import { useEffect, useState } from "react";
import { LuX, LuCircleCheck, LuCircleDashed, LuCircle } from "react-icons/lu";
import classroomService from "../../../../services/classroomService";

const STATUS = {
  completed: { label: "เรียนจบแล้ว", cls: "bg-emerald-50 text-emerald-800 border-emerald-200", Icon: LuCircleCheck },
  in_progress: { label: "กำลังเรียน", cls: "bg-amber-50 text-amber-800 border-amber-200", Icon: LuCircleDashed },
  not_started: { label: "ยังไม่เรียน", cls: "bg-[#FAFAFA] text-[#6B7773] border-[#E5E9E7]", Icon: LuCircle },
};

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "-");

/**
 * LearnerProgressModal — ความก้าวหน้ารายคน (Phase 2 ข้อ 18, UAT-039)
 * สถานะรายบท + ประวัติการทำแบบทดสอบและแบบฝึกหัดทุกครั้ง
 */
function LearnerProgressModal({ classroomId, learner, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!learner) return undefined;
    let cancelled = false;
    setData(null);
    setError("");
    classroomService
      .getLearnerProgress(classroomId, learner.user_id)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.response?.data?.message || "โหลดความก้าวหน้าของผู้เรียนไม่สำเร็จ กรุณาลองใหม่"));
    return () => {
      cancelled = true;
    };
  }, [classroomId, learner]);

  if (!learner) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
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
                  return (
                    <li key={l.lesson_id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E9E7] px-3 py-2 text-sm">
                      <span className="min-w-0 truncate text-[#26332F]">
                        {l.sequence_no ? `บทที่ ${l.sequence_no}: ` : ""}
                        {l.title}
                      </span>
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${st.cls}`}>
                        <st.Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {st.label}
                      </span>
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
    </div>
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
