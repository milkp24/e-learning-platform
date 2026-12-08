import VideoPlayer from "../../../components/common/VideoPlayer";
import CodeBlock from "../../lessons/components/CodeBlock/CodeBlock";

/**
 * QuestionMedia — วิดีโอและตัวอย่างโค้ดประกอบคำถาม (Phase 2 ข้อ 10–11, UAT-019–020)
 * วิดีโอใช้ VideoPlayer กลาง: YouTube, ไฟล์ที่อัปโหลด หรือลิงก์ .mp4/.webm
 */
function QuestionMedia({ question }) {
  const videoUrl = question?.video_url;
  const code = question?.code_snippet;
  if (!videoUrl && !code) return null;

  return (
    <div className="space-y-3">
      {videoUrl && <VideoPlayer url={videoUrl} />}
      {code && <CodeBlock code={code} language={question.code_language || "plaintext"} caption="ตัวอย่างโค้ดประกอบคำถาม" />}
    </div>
  );
}

export default QuestionMedia;
