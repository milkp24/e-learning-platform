import { LuFileText, LuImage, LuVideo, LuCode } from "react-icons/lu";
import CodeBlock from "../../../features/lessons/components/CodeBlock/CodeBlock";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

/**
 * ContentSection Component
 * แสดงรายการเนื้อหาประกอบแบบฝึกหัด (Text, Image, Video, Code Example)
 * เรียงลำดับตาม order และใช้ Jade Design System
 */
function ContentSection({ contents = [] }) {
  if (!contents || contents.length === 0) {
    return null;
  }

  // เรียงตาม order ที่กำหนดจาก Backend
  const sortedContents = [...contents].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2 border-b border-[#E5E9E7] pb-2">
        <LuFileText className="h-5 w-5 text-[#004643]" aria-hidden="true" />
        <h3 className="text-base font-bold text-[#26332F]">
          เนื้อหาและคู่มือประกอบแบบฝึกหัด
        </h3>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#ABD1C6]/30 text-[#004643]">
          {sortedContents.length} ส่วน
        </span>
      </div>

      <div className="space-y-4">
        {sortedContents.map((item, index) => {
          const type = (item.type || "").toLowerCase();
          const title = item.title || item.caption || `เนื้อหาส่วนที่ ${index + 1}`;
          const contentData = item.content_data || "";

          return (
            <div
              key={item.id || index}
              className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs transition hover:border-[#ABD1C6]"
            >
              {/* Header ของแต่ละ Content Item */}
              {title && (
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#E5E9E7]/60">
                  {type === "image" && <LuImage className="h-4 w-4 text-[#004643]" aria-hidden="true" />}
                  {type === "video" && <LuVideo className="h-4 w-4 text-[#004643]" aria-hidden="true" />}
                  {(type === "code" || type === "code_example") && <LuCode className="h-4 w-4 text-[#004643]" aria-hidden="true" />}
                  {type === "text" && <LuFileText className="h-4 w-4 text-[#004643]" aria-hidden="true" />}
                  <h4 className="text-sm font-bold text-[#26332F]">{title}</h4>
                </div>
              )}

              {/* Render ตามประเภทของเนื้อหา */}
              {type === "text" && (
                <div
                  className="prose max-w-none text-[#26332F] text-sm leading-relaxed whitespace-pre-wrap font-sans"
                  dangerouslySetInnerHTML={{ __html: contentData }}
                />
              )}

              {type === "image" && (
                <div className="space-y-2 text-center">
                  <div className="overflow-hidden rounded-xl bg-[#FAFAFA] border border-[#E5E9E7] p-2 inline-block max-w-full">
                    <img
                      src={resolveMediaUrl(contentData)}
                      alt={item.caption || title}
                      className="mx-auto max-h-[480px] w-auto rounded-lg object-contain"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = "/images/image-placeholder.svg";
                      }}
                    />
                  </div>
                  {item.caption && (
                    <p className="text-xs text-[#6B7773] italic">
                      {item.caption}
                    </p>
                  )}
                </div>
              )}

              {type === "video" && (
                <div className="space-y-2 text-center">
                  <div className="overflow-hidden rounded-xl bg-black border border-[#E5E9E7] p-2">
                    <video
                      src={resolveMediaUrl(contentData)}
                      controls
                      className="mx-auto max-h-[460px] w-full rounded-lg"
                    >
                      เบราว์เซอร์ของคุณไม่รองรับการเล่นวิดีโอ
                    </video>
                  </div>
                  {item.caption && (
                    <p className="text-xs text-[#6B7773] italic">
                      {item.caption}
                    </p>
                  )}
                  {contentData && (
                    <a
                      href={contentData}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs text-[#6B7773] hover:text-[#004643] underline font-mono"
                    >
                      เปิดลิงก์วิดีโอต้นฉบับ ↗
                    </a>
                  )}
                </div>
              )}

              {(type === "code" || type === "code_example") && (
                <CodeBlock
                  code={contentData}
                  language={item.language || "plaintext"}
                  caption={item.caption || title}
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default ContentSection;
