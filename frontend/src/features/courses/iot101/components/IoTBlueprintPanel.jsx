import { LuLayers, LuLock, LuCircleCheck, LuSparkles } from "react-icons/lu";

// ======================================================
// IoTBlueprintPanel (Phase 2 ข้อ 5): "พิมพ์เขียวระบบของฉัน" + Skill Tree ของ IoT 101
// ใช้ความก้าวหน้าจริงของบทเรียน (lesson.progress_status จาก API) แทน Mock Store เดิม
// - Chapter ที่เรียนจบ (กดปุ่ม "เรียนจบแล้ว") จะเติมช่องในพิมพ์เขียวและปลดล็อกความสามารถ
// - ลำดับ Layer และ Skill ตามเอกสารออกแบบหลักสูตร (หัวข้อ 4 และ 12.8)
// ======================================================
const BLUEPRINT = [
  { seq: 0, label: "ปัญหา (โลกจริง)", detail: "Problem → Information Need" },
  { seq: 1, label: "Sensor", detail: "รับรู้: แปลงโลกจริงเป็นข้อมูล" },
  { seq: 2, label: "Controller + Actuator", detail: "คิดและตอบสนอง: ESP32 → Relay → Pump" },
  { seq: 3, label: "Network + MQTT", detail: "สื่อสาร: Connectivity และ Publish / Subscribe" },
  { seq: 4, label: "Platform + Database + Dashboard", detail: "จดจำและมองเห็น" },
  { seq: 5, label: "Automation + Notification", detail: "ตัดสินใจเองและแจ้งคน" },
  { seq: 6, label: "Analytics + AI", detail: "เรียนรู้จากอดีต หาความผิดปกติ" },
  { seq: 7, label: "ระบบที่ออกแบบเอง", detail: "Problem → … → Action ครบทุก Layer" },
];

const SKILLS = [
  { key: "SENSE", seq: 1 },
  { key: "PROCESS", seq: 2 },
  { key: "ACT", seq: 2 },
  { key: "CONNECT", seq: 3 },
  { key: "COLLECT", seq: 4 },
  { key: "VISUALIZE", seq: 4 },
  { key: "AUTOMATE", seq: 5 },
  { key: "ANALYZE", seq: 6 },
  { key: "CREATE", seq: 7 },
];

function IoTBlueprintPanel({ lessons = [], showProgress = true }) {
  const done = new Set(
    lessons.filter((l) => l.progress_status === "completed").map((l) => Number(l.sequence_no))
  );
  const doneCount = BLUEPRINT.filter((b) => done.has(b.seq)).length;

  return (
    <section
      aria-label="พิมพ์เขียวระบบของฉัน"
      className="rounded-3xl border border-[#E5E9E7] bg-white p-5 sm:p-6 shadow-sm space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[#E5E9E7] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#004643] text-[#ABD1C6]">
              <LuLayers className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-lg sm:text-xl font-black text-[#26332F]">พิมพ์เขียวระบบของฉัน</h2>
          </div>
          <p className="text-xs sm:text-sm text-[#6B7773] mt-1">
            เรียนจบแต่ละ Chapter ช่องในพิมพ์เขียวจะถูกเติมทีละส่วน จนเป็นระบบสวนอัจฉริยะที่สมบูรณ์
          </p>
        </div>
        {showProgress && (
          <span className="self-start rounded-full bg-[#ABD1C6]/30 px-3 py-1 text-xs font-bold text-[#004643]">
            เติมแล้ว {doneCount} / {BLUEPRINT.length}
          </span>
        )}
      </div>

      <ol className="space-y-2">
        {BLUEPRINT.map((b, i) => {
          const unlocked = showProgress && done.has(b.seq);
          return (
            <li key={b.seq} className="flex items-stretch gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                    unlocked ? "bg-[#004643] text-white" : "bg-gray-100 text-gray-400 border border-gray-200"
                  }`}
                >
                  {unlocked ? <LuCircleCheck className="h-4 w-4" aria-hidden="true" /> : b.seq}
                </span>
                {i < BLUEPRINT.length - 1 && <span className="w-px flex-1 bg-[#E5E9E7]" aria-hidden="true" />}
              </div>
              <div
                className={`mb-1 flex-1 rounded-xl border px-3 py-2 ${
                  unlocked ? "border-[#ABD1C6] bg-[#ABD1C6]/15" : "border-dashed border-[#CBD5E1] bg-[#FAFAFA]"
                }`}
              >
                <p className={`text-sm font-bold ${unlocked ? "text-[#004643]" : "text-[#6B7773]"}`}>
                  {unlocked ? b.label : "???"}
                  <span className="ml-2 text-[11px] font-semibold text-[#6B7773]">Chapter {b.seq}</span>
                </p>
                <p className="text-xs text-[#6B7773]">
                  {unlocked ? b.detail : (
                    <span className="inline-flex items-center gap-1">
                      <LuLock className="h-3 w-3" aria-hidden="true" /> เรียนจบ Chapter {b.seq} เพื่อเติมช่องนี้
                    </span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <p className="flex items-center gap-1.5 text-xs font-bold text-[#26332F] mb-2">
          <LuSparkles className="h-3.5 w-3.5 text-[#004643]" aria-hidden="true" /> ความสามารถที่ปลดล็อก (Skill Tree)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SKILLS.map((s) => {
            const on = showProgress && done.has(s.seq);
            return (
              <span
                key={s.key}
                title={`ปลดล็อกเมื่อเรียนจบ Chapter ${s.seq}`}
                className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                  on ? "bg-[#004643] text-[#ABD1C6]" : "bg-gray-100 text-gray-400 border border-gray-200"
                }`}
              >
                {on ? "⚡" : "🔒"} {s.key}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default IoTBlueprintPanel;
