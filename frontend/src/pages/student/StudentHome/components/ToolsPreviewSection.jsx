import { Link } from "react-router-dom";
import { LuBookOpen, LuChartColumn, LuFlaskConical, LuRadio } from "react-icons/lu";

// การ์ดที่ใช้ได้แล้ว
const READY = [
  {
    to: "/classrooms",
    icon: LuBookOpen,
    iconClass: "text-[#004643]",
    title: "คอร์สเรียน",
    text: "เรียนเนื้อหา ทำแบบฝึกหัด และแบบทดสอบท้ายบท",
    cta: "เข้าเรียน →",
  },
  {
    to: "/my-results",
    icon: LuChartColumn,
    iconClass: "text-amber-600",
    title: "ผลการเรียนของฉัน",
    text: "คะแนนแบบทดสอบและแบบฝึกหัดทุกคอร์ส",
    cta: "ดูผลการเรียน →",
  },
];

// ฟีเจอร์ Phase 3 ยังไม่เปิดใช้ แสดงเป็น "เร็ว ๆ นี้" (เดิมเป็นลิงก์ #lab / #live ที่กดแล้วไม่ไปไหน)
const COMING_SOON = [
  { icon: LuFlaskConical, title: "ห้องแล็บจำลอง", text: "ทดลองต่อวงจรและโค้ดเสมือนจริง" },
  { icon: LuRadio, title: "ห้องเรียนสด", text: "ห้องเรียนถ่ายทอดสดกับอาจารย์" },
];

function ToolsPreviewSection() {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-black text-[#26332F]">เครื่องมือการเรียนรู้ของคุณ</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {READY.map(({ to, icon: Icon, iconClass, title, text, cta }) => (
          <Link
            key={to}
            to={to}
            className="group rounded-3xl border border-[#E5E9E7] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#ABD1C6] hover:shadow-md flex flex-col justify-between"
          >
            <div className="space-y-2">
              <Icon className={`h-7 w-7 ${iconClass}`} aria-hidden="true" />
              <h3 className="text-base font-black text-[#26332F] group-hover:text-[#004643]">{title}</h3>
              <p className="text-xs text-[#6B7773]">{text}</p>
            </div>
            <span className="pt-3 text-xs font-bold text-[#004643]">{cta}</span>
          </Link>
        ))}

        {COMING_SOON.map(({ icon: Icon, title, text }) => (
          <div
            key={title}
            aria-disabled="true"
            className="rounded-3xl border border-dashed border-[#E5E9E7] bg-[#FAFAFA] p-5 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <Icon className="h-7 w-7 text-[#9AA5A1]" aria-hidden="true" />
              <h3 className="text-base font-black text-[#6B7773]">{title}</h3>
              <p className="text-xs text-[#9AA5A1]">{text}</p>
            </div>
            <span className="mt-3 inline-block w-fit rounded-md bg-[#E5E9E7] px-2 py-0.5 text-[11px] font-bold text-[#6B7773]">
              เร็ว ๆ นี้
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default ToolsPreviewSection;
