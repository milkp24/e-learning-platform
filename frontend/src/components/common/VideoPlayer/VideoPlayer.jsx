import YouTubePlayer from "../../../features/lessons/components/YouTubePlayer";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

export const isYouTubeUrl = (url) => /(^|\/\/)(www\.|m\.)?(youtube(-nocookie)?\.com|youtu\.be)\//i.test((url || "").trim());

/**
 * VideoPlayer — ตัวเล่นวิดีโอกลาง ใช้ทั้งบทเรียน แบบฝึกหัด และแบบทดสอบ
 * - ลิงก์ YouTube → YouTubePlayer (youtube-nocookie + sandbox)
 * - ไฟล์ที่อัปโหลด (/api/v1/media/uploads/...) หรือลิงก์ .mp4/.webm → <video>
 */
function VideoPlayer({ url, caption, className = "" }) {
  const src = (url || "").trim();
  if (!src) return null;

  if (isYouTubeUrl(src)) {
    return (
      <div className={className}>
        <YouTubePlayer url={src} caption={caption} />
      </div>
    );
  }

  return (
    <div className={`space-y-2 text-center ${className}`}>
      <div className="overflow-hidden rounded-xl border border-[#E5E9E7] bg-black p-2">
        <video src={resolveMediaUrl(src)} controls preload="metadata" className="mx-auto max-h-[460px] w-full rounded-lg">
          เบราว์เซอร์ของคุณไม่รองรับการเล่นวิดีโอนี้
        </video>
      </div>
      {caption && <p className="text-xs italic text-[#6B7773]">{caption}</p>}
    </div>
  );
}

export default VideoPlayer;
