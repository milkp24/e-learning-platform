import { LuCode } from "react-icons/lu";
import VideoSourceInput, { validateVideoValue } from "../../../../components/common/VideoSourceInput";

export const CODE_LANGUAGE_OPTIONS = [
  { value: "plaintext", label: "ข้อความธรรมดา" },
  { value: "python", label: "Python" },
  { value: "javascript", label: "JavaScript" },
  { value: "c", label: "C" },
  { value: "cpp", label: "C++" },
  { value: "arduino", label: "Arduino" },
  { value: "java", label: "Java" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "json", label: "JSON" },
  { value: "sql", label: "SQL" },
  { value: "bash", label: "Bash" },
];

/** ตรวจลิงก์วิดีโอฝั่งหน้าเว็บ คืนข้อความผิดพลาด หรือ "" ถ้าผ่าน (Backend ตรวจซ้ำ) */
export function validateVideoUrl(url) {
  return validateVideoValue(url);
}

/**
 * QuestionMediaFields — วิดีโอและตัวอย่างโค้ดประกอบคำถาม (Phase 2 ข้อ 10–11, UAT-019–020)
 */
function QuestionMediaFields({ videoUrl, onVideoUrlChange, codeSnippet, onCodeSnippetChange, codeLanguage, onCodeLanguageChange }) {
  return (
    <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3.5 space-y-3">
      {/* วิดีโอ: อัปโหลดจากเครื่อง / ลิงก์ YouTube / ลิงก์ไฟล์วิดีโอ */}
      <VideoSourceInput value={videoUrl} onChange={onVideoUrlChange} label="วิดีโอประกอบคำถาม" />

      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="text-xs font-bold text-[#26332F] flex items-center gap-1.5">
            <LuCode className="h-4 w-4 text-[#004643]" aria-hidden="true" />
            <span>ตัวอย่างโค้ดประกอบคำถาม (ถ้ามี)</span>
          </label>
          <select
            value={codeLanguage}
            onChange={(e) => onCodeLanguageChange(e.target.value)}
            className="rounded-lg border border-[#E5E9E7] bg-white px-2 py-1 text-xs outline-none focus:border-[#ABD1C6] cursor-pointer"
            aria-label="ภาษาของตัวอย่างโค้ด"
          >
            {CODE_LANGUAGE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <textarea
          rows={4}
          value={codeSnippet}
          onChange={(e) => onCodeSnippetChange(e.target.value)}
          placeholder="วางโค้ดที่ต้องการให้ผู้เรียนอ่านประกอบคำถาม"
          spellCheck={false}
          className="w-full rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-2 text-xs font-mono outline-none focus:border-[#ABD1C6]"
        />
      </div>
    </div>
  );
}

export default QuestionMediaFields;
