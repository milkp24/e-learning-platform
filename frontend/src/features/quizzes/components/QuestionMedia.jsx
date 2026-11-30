import YouTubePlayer from "../../lessons/components/YouTubePlayer";
import CodeBlock from "../../lessons/components/CodeBlock/CodeBlock";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

const isYouTube = (url) => /youtube\.com|youtu\.be/i.test(url || "");

/**
 * QuestionMedia — วิดีโอและตัวอย่างโค้ดประกอบคำถาม (Phase 2 ข้อ 10–11, UAT-019–020)
 * ใช้รูปแบบเดียวกับหน้าบทเรียน: YouTube เล่นผ่าน YouTubePlayer, ไฟล์วิดีโอเล่นด้วย <video>
 */
function QuestionMedia({ question }) {
  const videoUrl = question?.video_url;
  const code = question?.code_snippet;
  if (!videoUrl && !code) return null;

  return (
    <div className="space-y-3">
      {videoUrl &&
        (isYouTube(videoUrl) ? (
          <YouTubePlayer url={videoUrl} />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E5E9E7] bg-black p-3 text-center">
            <video src={resolveMediaUrl(videoUrl)} controls className="mx-auto max-h-[420px] w-full rounded-lg">
              เบราว์เซอร์ของคุณไม่รองรับการเล่นวิดีโอนี้
            </video>
          </div>
        ))}
      {code && <CodeBlock code={code} language={question.code_language || "plaintext"} caption="ตัวอย่างโค้ดประกอบคำถาม" />}
    </div>
  );
}

export default QuestionMedia;
