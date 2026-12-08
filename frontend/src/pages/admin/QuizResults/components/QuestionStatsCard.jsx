import { useState } from "react";
import { LuChevronDown, LuChevronRight, LuCheck, LuX } from "react-icons/lu";
import AnswerValue from "./AnswerValue";
import { fmtPercent, TYPE_LABELS } from "./format";

// ======================================================
// QuestionStatsCard — สถิติของคำถาม 1 ข้อ (แท็บ "รายข้อ")
// จำนวนครั้งที่ตอบ/ผู้ตอบ ตอบถูก ตอบผิด ไม่ได้ตอบ เปอร์เซ็นต์ตอบถูก เฉลย
// สัดส่วนการเลือกแต่ละตัวเลือก (ข้อแบบเลือกตอบ) และรายละเอียดคำตอบของผู้เรียนแต่ละครั้ง
// ======================================================
function QuestionStatsCard({ question: q, index, total, hasSubmissions }) {
  const [open, setOpen] = useState(false);
  const accuracy = q.accuracy;

  return (
    <div className="rounded-[16px] border border-[#E5E9E7] bg-white p-5 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7773]">
        <span className="font-bold text-[#26332F]">ข้อที่ {index + 1} จาก {total}</span>
        <span>{TYPE_LABELS[q.question_type] || q.question_type} · {q.points} คะแนน</span>
      </div>
      <p className="font-semibold text-[#26332F] whitespace-pre-wrap">{q.question_text}</p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Mini label="ผู้ตอบ" value={hasSubmissions ? `${q.respondents} คน` : "-"} sub={hasSubmissions ? `${q.answered} ครั้ง` : ""} />
        <Mini label="ตอบถูก" value={hasSubmissions ? q.correct : "-"} tone="text-emerald-700" />
        <Mini label="ตอบผิด" value={hasSubmissions ? q.incorrect : "-"} tone="text-rose-700" />
        <Mini label="ไม่ได้ตอบ" value={hasSubmissions ? q.unanswered : "-"} />
        <Mini label="% ตอบถูก" value={fmtPercent(accuracy)} sub="จากการส่งทั้งหมด" />
      </div>
      {accuracy != null && (
        <div className="h-2 overflow-hidden rounded-full bg-[#E5E9E7]" role="img" aria-label={`ตอบถูก ${accuracy}%`}>
          <div className="h-full bg-emerald-500" style={{ width: `${accuracy}%` }} />
        </div>
      )}

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-sm text-emerald-950">
        <span className="mb-1 block text-[11px] font-bold text-emerald-800">เฉลย</span>
        <AnswerValue value={q.correct_answer} emptyText="-" />
      </div>

      {q.options && hasSubmissions && (
        <div className="space-y-2">
          {q.options.map((o) => (
            <div key={o.option_id}>
              <div className="flex justify-between gap-3 text-xs">
                <span className={o.is_correct ? "font-bold text-emerald-800" : "text-[#26332F]"}>
                  <AnswerValue value={o.option_text} emptyText="-" />{o.is_correct ? " (เฉลย)" : ""}
                </span>
                <span className="shrink-0 text-[#6B7773]">{o.responses} ครั้ง · {o.percent}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#E5E9E7]">
                <div className={`h-full ${o.is_correct ? "bg-emerald-500" : "bg-[#ABD1C6]"}`} style={{ width: `${o.percent}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {hasSubmissions && (
        <div>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E9E7] px-2.5 py-1.5 text-xs font-bold text-[#004643] hover:bg-[#FAFAFA] cursor-pointer">
            {open ? <LuChevronDown className="h-4 w-4" aria-hidden="true" /> : <LuChevronRight className="h-4 w-4" aria-hidden="true" />}
            {open ? "ซ่อนรายละเอียดคำตอบ" : `ดูรายละเอียดคำตอบ (${q.responses.length})`}
          </button>
          {open && (
            q.responses.length === 0 ? (
              <p className="py-4 text-sm text-[#6B7773]">ยังไม่มีผู้เรียนตอบข้อนี้</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E9E7] text-left text-[#6B7773]">
                      <th className="py-2 pr-3 font-semibold">ผู้เรียน</th>
                      <th className="px-3 py-2 font-semibold text-center">ครั้งที่</th>
                      <th className="px-3 py-2 font-semibold">คำตอบ</th>
                      <th className="px-3 py-2 font-semibold">ผล</th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.responses.map((r) => (
                      <tr key={r.attempt_id} className="border-b border-[#E5E9E7]/70 align-top">
                        <td className="py-2 pr-3">
                          <p className="font-semibold text-[#26332F]">{r.name}</p>
                          <p className="text-[11px] text-[#6B7773]">{r.email || "-"}</p>
                        </td>
                        <td className="px-3 py-2 text-center">{r.attempt_no}</td>
                        <td className="px-3 py-2 break-words"><AnswerValue value={r.answer} /></td>
                        <td className="px-3 py-2">
                          {r.is_correct ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700"><LuCheck className="h-3.5 w-3.5" aria-hidden="true" /> ถูก</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-rose-700"><LuX className="h-3.5 w-3.5" aria-hidden="true" /> ผิด</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

function Mini({ label, value, sub, tone = "" }) {
  return (
    <div className="rounded-xl border border-[#E5E9E7] px-3 py-2">
      <p className="text-[11px] text-[#6B7773]">{label}</p>
      <p className={`text-base font-black ${tone || "text-[#26332F]"}`}>{value}</p>
      {sub && <p className="text-[10px] text-[#6B7773]">{sub}</p>}
    </div>
  );
}

export default QuestionStatsCard;
