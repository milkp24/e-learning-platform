import { useState, useEffect, useRef } from "react";
import {
  LuX,
  LuPlus,
  LuTrash2,
  LuArrowUp,
  LuArrowDown,
  LuCheck,
  LuUpload,
  LuImage,
  LuLink,
} from "react-icons/lu";
import mediaService, { validateImageFile, IMAGE_ACCEPT } from "../../../../services/mediaService";
import { notify } from "../../../../store/useToastStore";
import QuestionMediaFields, { validateVideoUrl } from "./QuestionMediaFields";
import { resolveMediaUrl } from "../../../../utils/mediaUrl";

/**
 * QuestionEditorModal Component
 * ป๊อปอัปสำหรับสร้างและแก้ไขข้อสอบ
 * รองรับ:
 * - ปรนัย (Multiple Choice)
 * - ถูก / ผิด (True / False)
 * - เลือกรูปภาพ (Image Choice)
 * - จับคู่ (Matching: Text->Text, Image->Text, Image->Image, Text->Image)
 * - เรียงลำดับ (Ordering)
 * - อัปโหลดรูปภาพผ่าน /api/v1/media/upload หรือใส่ Image URL
 * - ดูตัวอย่างรูปภาพ (Preview) แบบเรียลไทม์
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function QuestionEditorModal({
  isOpen,
  onClose,
  initialQuestion = null, // null = add, object = edit
  onSubmit,
  loading = false,
}) {
  const [questionText, setQuestionText] = useState("");
  const [questionType, setQuestionType] = useState("multiple_choice");
  const [points, setPoints] = useState(1);
  const [explanation, setExplanation] = useState("");
  const [questionImageUrl, setQuestionImageUrl] = useState("");
  const [uploadingQImg, setUploadingQImg] = useState(false);
  // Phase 2 ข้อ 10–11: วิดีโอและตัวอย่างโค้ดประกอบคำถาม
  const [videoUrl, setVideoUrl] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("plaintext");
  // Phase 2 ข้อ 8: คำตอบที่ยอมรับของคำถามแบบข้อความ
  const [shortAnswers, setShortAnswers] = useState([""]);

  // Multiple Choice / Image Choice options: [{ text: "", image_url: "", is_correct: false }]
  const [mcOptions, setMcOptions] = useState([
    { text: "", image_url: "", is_correct: true },
    { text: "", image_url: "", is_correct: false },
    { text: "", image_url: "", is_correct: false },
    { text: "", image_url: "", is_correct: false },
  ]);

  // True / False correct choice: 'true' | 'false'
  const [tfCorrect, setTfCorrect] = useState("true");

  // Matching pairs: [{ left: "", right: "" }]
  const [matchingPairs, setMatchingPairs] = useState([
    { left: "", right: "" },
    { left: "", right: "" },
  ]);

  // Ordering items: [{ text: "" }]
  const [orderingItems, setOrderingItems] = useState([
    { text: "" },
    { text: "" },
    { text: "" },
  ]);

  const qFileInputRef = useRef(null);

  // Helper อัปโหลดรูปภาพผ่าน Backend API
  const handleUploadImage = async (file, onDone, setUploadingState) => {
    if (!file) return;
    // ตรวจชนิดและขนาดไฟล์ก่อนอัปโหลด (PNG/JPG/WEBP ไม่เกิน 5 MB) ไม่ผ่านจะไม่บันทึก
    const invalid = validateImageFile(file);
    if (invalid) {
      notify.error(invalid);
      return;
    }
    setUploadingState(true);
    try {
      const data = await mediaService.uploadImage(file);
      const url = data.relative_url || data.file_url;
      onDone(url);
    } catch (err) {
      notify.error(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "อัปโหลดรูปภาพล้มเหลว กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setUploadingState(false);
    }
  };

  useEffect(() => {
    if (initialQuestion) {
      setQuestionText(initialQuestion.question_text || "");
      const qType = initialQuestion.question_type || "multiple_choice";
      setQuestionType(qType);
      setPoints(initialQuestion.points ?? 1);
      setExplanation(initialQuestion.explanation || "");
      setQuestionImageUrl(initialQuestion.image_url || "");
      setVideoUrl(initialQuestion.video_url || "");
      setCodeSnippet(initialQuestion.code_snippet || "");
      setCodeLanguage(initialQuestion.code_language || "plaintext");

      const rawOpts = initialQuestion.options || [];
      if (qType === "short_answer") {
        const answers = rawOpts.map((o) => o.option_text || "").filter(Boolean);
        setShortAnswers(answers.length > 0 ? answers : [""]);
      }

      if (qType === "multiple_choice" || qType === "image_choice") {
        if (rawOpts.length > 0) {
          setMcOptions(
            rawOpts.map((o) => ({
              text: o.option_text || "",
              image_url: o.image_url || "",
              is_correct: Boolean(o.is_correct),
            }))
          );
        } else {
          setMcOptions([
            { text: "", image_url: "", is_correct: true },
            { text: "", image_url: "", is_correct: false },
          ]);
        }
      } else if (qType === "true_false") {
        const correctOpt = rawOpts.find((o) => o.is_correct);
        if (correctOpt && (correctOpt.option_text || "").toLowerCase().includes("ผิด")) {
          setTfCorrect("false");
        } else {
          setTfCorrect("true");
        }
      } else if (qType === "matching") {
        if (rawOpts.length > 0) {
          const pairs = [];
          for (const o of rawOpts) {
            const txt = o.option_text || "";
            if (txt.startsWith("{") && txt.endsWith("}")) {
              try {
                const data = JSON.parse(txt);
                pairs.push({
                  left: data.left || data.item || "",
                  right: data.right || data.match || "",
                });
                continue;
              } catch {
                // fall through
              }
            }
            if (txt.includes("->")) {
              const [l, r] = txt.split("->", 2);
              pairs.push({ left: l.trim(), right: r.trim() });
            } else if (txt.includes("::")) {
              const [l, r] = txt.split("::", 2);
              pairs.push({ left: l.trim(), right: r.trim() });
            } else if (o.image_url) {
              pairs.push({ left: txt.trim(), right: o.image_url.trim() });
            } else {
              pairs.push({ left: txt, right: "" });
            }
          }
          setMatchingPairs(pairs.length > 0 ? pairs : [{ left: "", right: "" }, { left: "", right: "" }]);
        }
      } else if (qType === "ordering") {
        if (rawOpts.length > 0) {
          setOrderingItems(rawOpts.map((o) => ({ text: o.option_text || "" })));
        }
      }
    } else {
      // Reset defaults
      setQuestionText("");
      setQuestionType("multiple_choice");
      setPoints(1);
      setExplanation("");
      setQuestionImageUrl("");
      setTfCorrect("true");
      setMcOptions([
        { text: "", image_url: "", is_correct: true },
        { text: "", image_url: "", is_correct: false },
        { text: "", image_url: "", is_correct: false },
        { text: "", image_url: "", is_correct: false },
      ]);
      setMatchingPairs([
        { left: "", right: "" },
        { left: "", right: "" },
      ]);
      setOrderingItems([
        { text: "" },
        { text: "" },
        { text: "" },
      ]);
    }
  }, [initialQuestion, isOpen]);

  if (!isOpen) return null;

  // Multiple Choice Handlers
  const handleAddMcOption = () => {
    setMcOptions((prev) => [...prev, { text: "", image_url: "", is_correct: false }]);
  };

  const handleRemoveMcOption = (idx) => {
    if (mcOptions.length <= 2) return;
    setMcOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleMcFieldChange = (idx, field, val) => {
    setMcOptions((prev) => {
      const copy = [...prev];
      copy[idx][field] = val;
      return copy;
    });
  };

  const handleSetMcCorrect = (idx) => {
    setMcOptions((prev) =>
      prev.map((opt, i) => ({
        ...opt,
        is_correct: i === idx,
      }))
    );
  };

  // Matching Handlers
  const handleAddPair = () => {
    setMatchingPairs((prev) => [...prev, { left: "", right: "" }]);
  };

  const handleRemovePair = (idx) => {
    if (matchingPairs.length <= 2) return;
    setMatchingPairs((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePairChange = (idx, side, val) => {
    setMatchingPairs((prev) => {
      const copy = [...prev];
      copy[idx][side] = val;
      return copy;
    });
  };

  // Ordering Handlers
  const handleAddOrderItem = () => {
    setOrderingItems((prev) => [...prev, { text: "" }]);
  };

  const handleRemoveOrderItem = (idx) => {
    if (orderingItems.length <= 2) return;
    setOrderingItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleOrderItemChange = (idx, text) => {
    setOrderingItems((prev) => {
      const copy = [...prev];
      copy[idx].text = text;
      return copy;
    });
  };

  const handleMoveOrderItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= orderingItems.length) return;
    setOrderingItems((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // กันบันทึกทับด้วยประเภทที่ไม่ตรงกับคำถามเดิม (ข้อมูลคู่จับคู่/ลำดับ/คำตอบของประเภทเดิมจะหาย)
    if (initialQuestion?.question_type && questionType !== initialQuestion.question_type) {
      notify.error("ประเภทคำถามในฟอร์มไม่ตรงกับคำถามเดิม จึงยังไม่บันทึก กรุณากดยกเลิกแล้วเปิดแก้ไขใหม่");
      return;
    }
    if (!questionText.trim()) {
      notify.error("กรุณากรอกข้อความโจทย์คำถาม");
      return;
    }

    let formattedOptions = [];

    if (questionType === "multiple_choice" || questionType === "image_choice") {
      const valid = mcOptions.filter((o) => o.text.trim() || o.image_url.trim());
      if (valid.length < 2) {
        notify.error("กรุณากรอกตัวเลือกอย่างน้อย 2 ข้อ");
        return;
      }
      const hasCorrect = valid.some((o) => o.is_correct);
      if (!hasCorrect) {
        notify.error("กรุณากำหนดคำตอบที่ถูกต้องอย่างน้อย 1 ข้อ");
        return;
      }
      formattedOptions = valid.map((o, idx) => ({
        option_text: o.text.trim() || `ตัวเลือกที่ ${idx + 1}`,
        image_url: o.image_url.trim() || null,
        is_correct: Boolean(o.is_correct),
        order_no: idx + 1,
      }));
    } else if (questionType === "true_false") {
      formattedOptions = [
        {
          option_text: "ถูก (True)",
          is_correct: tfCorrect === "true",
          order_no: 1,
        },
        {
          option_text: "ผิด (False)",
          is_correct: tfCorrect === "false",
          order_no: 2,
        },
      ];
    } else if (questionType === "matching") {
      const valid = matchingPairs.filter((p) => p.left.trim() && p.right.trim());
      if (valid.length < 2) {
        notify.error("กรุณากรอกคู่จับคู่อย่างน้อย 2 คู่");
        return;
      }
      formattedOptions = valid.map((p, idx) => {
        // ใช้ Delimiter -> หากเป็นข้อความทั่วไป หรือใช้ JSON หากเป็น URL
        const isLeftUrl = p.left.startsWith("http://") || p.left.startsWith("https://") || p.left.startsWith("/api/");
        const isRightUrl = p.right.startsWith("http://") || p.right.startsWith("https://") || p.right.startsWith("/api/");
        let optText = `${p.left.trim()} -> ${p.right.trim()}`;
        if (isLeftUrl || isRightUrl) {
          optText = JSON.stringify({ left: p.left.trim(), right: p.right.trim() });
        }
        return {
          option_text: optText,
          image_url: isRightUrl ? p.right.trim() : null,
          is_correct: true,
          order_no: idx + 1,
        };
      });
    } else if (questionType === "short_answer") {
      const valid = [...new Set(shortAnswers.map((a) => a.trim()).filter(Boolean))];
      if (valid.length < 1) {
        notify.error("กรุณากำหนดคำตอบที่ถูกอย่างน้อย 1 คำตอบ");
        return;
      }
      formattedOptions = valid.map((text, idx) => ({ option_text: text, is_correct: true, order_no: idx + 1 }));
    } else if (questionType === "ordering") {
      const valid = orderingItems.filter((i) => i.text.trim());
      if (valid.length < 2) {
        notify.error("กรุณากรอกขั้นตอนอย่างน้อย 2 ขั้นตอน");
        return;
      }
      formattedOptions = valid.map((i, idx) => ({
        option_text: i.text.trim(),
        is_correct: true,
        order_no: idx + 1,
      }));
    }

    const videoError = validateVideoUrl(videoUrl);
    if (videoError) {
      notify.error(videoError);
      return;
    }

    onSubmit({
      question_text: questionText.trim(),
      question_type: questionType,
      image_url: questionImageUrl.trim() || null,
      video_url: videoUrl.trim() || null,
      code_snippet: codeSnippet.trim() ? codeSnippet : null,
      code_language: codeLanguage || "plaintext",
      points: Number(points) || 1,
      explanation: explanation.trim() || null,
      options: formattedOptions,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E9E7]">
          <h2 className="text-lg sm:text-xl font-bold text-[#26332F]">
            {initialQuestion ? "แก้ไขข้อสอบ" : "เพิ่มข้อสอบใหม่"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7773] hover:text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
          >
            <LuX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* ประเภทข้อสอบ & คะแนน */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#26332F] mb-1">
                ประเภทข้อสอบ *
              </label>
              {/* แก้ไขคำถามเดิม: ล็อกประเภท กันเผลอเปลี่ยน (เช่น เลื่อนเมาส์บนช่อง) แล้วบันทึกทับจนคู่จับคู่/ลำดับ/คำตอบหาย
                  ต้องการประเภทอื่นให้สร้างคำถามใหม่ */}
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                disabled={Boolean(initialQuestion)}
                aria-describedby={initialQuestion ? "question-type-locked-help" : undefined}
                className="w-full rounded-xl border border-[#E5E9E7] px-3.5 py-2.5 text-sm outline-none focus:border-[#ABD1C6] cursor-pointer bg-white disabled:cursor-not-allowed disabled:bg-[#FAFAFA] disabled:text-[#26332F]"
              >
                <option value="multiple_choice">ปรนัย (Multiple Choice)</option>
                <option value="true_false">ถูก / ผิด (True / False)</option>
                <option value="image_choice">เลือกรูปภาพ (Image Choice)</option>
                <option value="matching">จับคู่ (Matching)</option>
                <option value="ordering">เรียงลำดับ (Ordering)</option>
                <option value="short_answer">ตอบแบบข้อความ (Short Answer)</option>
              </select>
              {initialQuestion && (
                <p id="question-type-locked-help" className="mt-1 text-[11px] text-[#6B7773]">
                  เปลี่ยนประเภทของคำถามที่สร้างแล้วไม่ได้ ถ้าต้องการประเภทอื่นให้เพิ่มคำถามใหม่
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#26332F] mb-1">
                คะแนนประจำข้อ *
              </label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                required
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                placeholder="1.0"
                className="w-full rounded-xl border border-[#E5E9E7] px-3.5 py-2.5 text-sm outline-none focus:border-[#ABD1C6]"
              />
            </div>
          </div>

          {/* ข้อความโจทย์คำถาม */}
          <div>
            <label className="block text-xs font-bold text-[#26332F] mb-1">
              ข้อความโจทย์คำถาม *
            </label>
            <textarea
              rows={3}
              required
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="ระบุข้อความคำถามที่ต้องการให้ผู้เรียนตอบ..."
              className="w-full rounded-xl border border-[#E5E9E7] px-4 py-2.5 text-sm outline-none focus:border-[#ABD1C6]"
            />
          </div>

          {/* รูปภาพประกอบคำถาม (Question Image) */}
          <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#26332F] flex items-center gap-1.5">
                <LuImage className="h-4 w-4 text-[#004643]" />
                <span>รูปภาพประกอบคำถาม (ถ้ามี)</span>
              </label>
              {questionImageUrl && (
                <button
                  type="button"
                  onClick={() => setQuestionImageUrl("")}
                  className="text-xs text-rose-600 hover:underline cursor-pointer"
                >
                  ลบรูปภาพ
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={questionImageUrl}
                onChange={(e) => setQuestionImageUrl(e.target.value)}
                placeholder="ระบุ URL รูปภาพ เช่น https://... หรืออัปโหลดไฟล์"
                className="flex-1 rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-[#ABD1C6]"
              />

              <input
                type="file"
                ref={qFileInputRef}
                accept={IMAGE_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    handleUploadImage(f, (url) => setQuestionImageUrl(url), setUploadingQImg);
                  }
                }}
              />

              <button
                type="button"
                disabled={uploadingQImg}
                onClick={() => qFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E9E7] bg-white px-3 py-2 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] cursor-pointer shrink-0 disabled:opacity-50"
              >
                <LuUpload className="h-3.5 w-3.5" />
                <span>{uploadingQImg ? "กำลังอัปโหลด..." : "อัปโหลดรูป"}</span>
              </button>
            </div>

            {/* แสดงภาพตัวอย่าง Preview */}
            {questionImageUrl && (
              <div className="mt-2 flex items-center justify-center p-2 rounded-xl bg-white border border-[#E5E9E7]">
                <img
                  src={resolveMediaUrl(questionImageUrl)}
                  alt="Question Preview"
                  className="max-h-40 w-auto rounded-lg object-contain shadow-2xs"
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
              </div>
            )}
          </div>

          {/* วิดีโอและตัวอย่างโค้ดประกอบคำถาม */}
          <QuestionMediaFields
            videoUrl={videoUrl}
            onVideoUrlChange={setVideoUrl}
            codeSnippet={codeSnippet}
            onCodeSnippetChange={setCodeSnippet}
            codeLanguage={codeLanguage}
            onCodeLanguageChange={setCodeLanguage}
          />

          {/* ส่วนตัวเลือกตามประเภทข้อสอบ */}
          <div className="rounded-2xl border border-[#E5E9E7] bg-[#FAFAFA] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#26332F]">
                {(questionType === "multiple_choice" || questionType === "image_choice") &&
                  "ตัวเลือกและเฉลยคำตอบ (ติ๊กถูกข้อที่ถูกต้อง)"}
                {questionType === "true_false" && "เลือกเฉลยคำตอบที่ถูกต้อง"}
                {questionType === "matching" && "กำหนดคู่ที่ถูกต้อง (ซ้าย -> ขวา / รองรับทั้งข้อความและรูปภาพ)"}
                {questionType === "ordering" && "กำหนดขั้นตอนตามลำดับที่ถูกต้อง (1 คือขั้นตอนแรก)"}
                {questionType === "short_answer" && "คำตอบที่ถูก (กำหนดได้หลายแบบ ไม่สนตัวพิมพ์เล็ก/ใหญ่)"}
              </span>
            </div>

            {/* 1. Multiple Choice & Image Choice Options */}
            {(questionType === "multiple_choice" || questionType === "image_choice") && (
              <div className="space-y-3">
                {mcOptions.map((opt, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[#E5E9E7] bg-white space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSetMcCorrect(idx)}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
                          opt.is_correct
                            ? "bg-emerald-700 text-white border-emerald-700 shadow-2xs"
                            : "bg-[#FAFAFA] border-[#E5E9E7] text-[#6B7773] hover:border-[#ABD1C6]"
                        }`}
                        title={opt.is_correct ? "เฉลยข้อนี้ (ถูกต้อง)" : "คลิกเพื่อตั้งเป็นเฉลย"}
                      >
                        <LuCheck className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => handleMcFieldChange(idx, "text", e.target.value)}
                        placeholder={`ข้อความตัวเลือกที่ ${idx + 1} ${
                          questionType === "image_choice" ? "(ไม่บังคับถ้ามีรูป)" : ""
                        }`}
                        className="flex-1 rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#ABD1C6]"
                      />

                      {mcOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMcOption(idx)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          title="ลบตัวเลือก"
                        >
                          <LuTrash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* ช่องใส่รูปภาพของ Option */}
                    <div className="flex items-center gap-2 pl-11">
                      <input
                        type="text"
                        value={opt.image_url}
                        onChange={(e) => handleMcFieldChange(idx, "image_url", e.target.value)}
                        placeholder={`URL รูปภาพตัวเลือกที่ ${idx + 1} (ถ้ามี)`}
                        className="flex-1 rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-1.5 text-xs outline-none focus:border-[#ABD1C6]"
                      />

                      <label className="inline-flex items-center gap-1 rounded-xl border border-[#E5E9E7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#26332F] hover:bg-[#FAFAFA] cursor-pointer shrink-0">
                        <LuUpload className="h-3 w-3" />
                        <span>อัปโหลด</span>
                        <input
                          type="file"
                          accept={IMAGE_ACCEPT}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleUploadImage(
                                f,
                                (url) => handleMcFieldChange(idx, "image_url", url),
                                () => {}
                              );
                            }
                          }}
                        />
                      </label>

                      {opt.image_url && (
                        <img
                          src={resolveMediaUrl(opt.image_url)}
                          alt="Option Preview"
                          className="h-9 w-9 object-contain rounded border border-[#E5E9E7] bg-white"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      )}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddMcOption}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#26332F] hover:underline cursor-pointer pt-1"
                >
                  <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>เพิ่มตัวเลือก</span>
                </button>
              </div>
            )}

            {/* 2. True / False Options */}
            {questionType === "true_false" && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTfCorrect("true")}
                  className={`p-4 rounded-xl border text-center transition cursor-pointer ${
                    tfCorrect === "true"
                      ? "border-emerald-700 bg-emerald-50 text-emerald-900 font-bold ring-2 ring-emerald-700"
                      : "border-[#E5E9E7] bg-white text-[#26332F]"
                  }`}
                >
                  <div className="text-base font-black">ถูก (True)</div>
                  <span className="text-xs text-[#6B7773]">
                    {tfCorrect === "true" ? "✓ เป็นคำตอบที่ถูกต้อง" : "คลิกเพื่อเลือกเป็นเฉลย"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTfCorrect("false")}
                  className={`p-4 rounded-xl border text-center transition cursor-pointer ${
                    tfCorrect === "false"
                      ? "border-emerald-700 bg-emerald-50 text-emerald-900 font-bold ring-2 ring-emerald-700"
                      : "border-[#E5E9E7] bg-white text-[#26332F]"
                  }`}
                >
                  <div className="text-base font-black">ผิด (False)</div>
                  <span className="text-xs text-[#6B7773]">
                    {tfCorrect === "false" ? "✓ เป็นคำตอบที่ถูกต้อง" : "คลิกเพื่อเลือกเป็นเฉลย"}
                  </span>
                </button>
              </div>
            )}

            {/* 3. Matching Pairs */}
            {questionType === "matching" && (
              <div className="space-y-3">
                {matchingPairs.map((pair, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[#E5E9E7] bg-white space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#6B7773] w-5">#{idx + 1}</span>

                      {/* รายการซ้าย */}
                      <div className="flex-1 space-y-1">
                        <input
                          type="text"
                          required
                          value={pair.left}
                          onChange={(e) => handlePairChange(idx, "left", e.target.value)}
                          placeholder="ข้อความซ้าย หรือ URL รูปภาพ"
                          className="w-full rounded-xl border border-[#E5E9E7] px-3 py-1.5 text-xs outline-none focus:border-[#ABD1C6]"
                        />
                        <div className="flex items-center gap-1.5">
                          <label className="inline-flex items-center gap-1 text-[11px] text-[#004643] hover:underline cursor-pointer">
                            <LuUpload className="h-3 w-3" />
                            <span>อัปโหลดรูปซ้าย</span>
                            <input
                              type="file"
                              accept={IMAGE_ACCEPT}
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  handleUploadImage(
                                    f,
                                    (url) => handlePairChange(idx, "left", url),
                                    () => {}
                                  );
                                }
                              }}
                            />
                          </label>
                          {pair.left && (pair.left.startsWith("http") || pair.left.startsWith("/api/")) && (
                            <img
                              src={pair.left}
                              alt="Left preview"
                              className="h-6 w-6 object-contain rounded border"
                            />
                          )}
                        </div>
                      </div>

                      <span className="text-[#6B7773] font-bold text-xs shrink-0">{"->"}</span>

                      {/* รายการขวา */}
                      <div className="flex-1 space-y-1">
                        <input
                          type="text"
                          required
                          value={pair.right}
                          onChange={(e) => handlePairChange(idx, "right", e.target.value)}
                          placeholder="ข้อความขวา หรือ URL รูปภาพ"
                          className="w-full rounded-xl border border-[#E5E9E7] px-3 py-1.5 text-xs outline-none focus:border-[#ABD1C6]"
                        />
                        <div className="flex items-center gap-1.5">
                          <label className="inline-flex items-center gap-1 text-[11px] text-[#004643] hover:underline cursor-pointer">
                            <LuUpload className="h-3 w-3" />
                            <span>อัปโหลดรูปขวา</span>
                            <input
                              type="file"
                              accept={IMAGE_ACCEPT}
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  handleUploadImage(
                                    f,
                                    (url) => handlePairChange(idx, "right", url),
                                    () => {}
                                  );
                                }
                              }}
                            />
                          </label>
                          {pair.right && (pair.right.startsWith("http") || pair.right.startsWith("/api/")) && (
                            <img
                              src={pair.right}
                              alt="Right preview"
                              className="h-6 w-6 object-contain rounded border"
                            />
                          )}
                        </div>
                      </div>

                      {matchingPairs.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePair(idx)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer shrink-0"
                          title="ลบคู่นี้"
                        >
                          <LuTrash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddPair}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#26332F] hover:underline cursor-pointer pt-1"
                >
                  <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>เพิ่มคู่จับคู่</span>
                </button>
              </div>
            )}

            {/* 5. Short Answer: คำตอบที่ยอมรับ */}
            {questionType === "short_answer" && (
              <div className="space-y-2.5">
                {shortAnswers.map((ans, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={ans}
                      onChange={(e) => {
                        const next = [...shortAnswers];
                        next[idx] = e.target.value;
                        setShortAnswers(next);
                      }}
                      placeholder={idx === 0 ? "เช่น Sensor" : "คำตอบอื่นที่ถือว่าถูก เช่น เซนเซอร์"}
                      className="flex-1 rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#ABD1C6]"
                    />
                    {shortAnswers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setShortAnswers(shortAnswers.filter((_, i) => i !== idx))}
                        className="rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        ลบ
                      </button>
                    )}
                  </div>
                ))}
                {shortAnswers.length < 20 && (
                  <button
                    type="button"
                    onClick={() => setShortAnswers([...shortAnswers, ""])}
                    className="text-xs font-bold text-[#004643] hover:underline cursor-pointer"
                  >
                    + เพิ่มคำตอบที่ยอมรับ
                  </button>
                )}
              </div>
            )}

            {/* 4. Ordering Items */}
            {questionType === "ordering" && (
              <div className="space-y-2.5">
                {orderingItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#26332F] text-white text-xs font-bold font-mono">
                      #{idx + 1}
                    </span>

                    <input
                      type="text"
                      required
                      value={item.text}
                      onChange={(e) => handleOrderItemChange(idx, e.target.value)}
                      placeholder={`ขั้นตอนลำดับที่ ${idx + 1}`}
                      className="flex-1 rounded-xl border border-[#E5E9E7] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#ABD1C6]"
                    />

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveOrderItem(idx, -1)}
                        className="p-1.5 rounded-lg border border-[#E5E9E7] bg-white text-[#26332F] hover:bg-[#FAFAFA] disabled:opacity-30 cursor-pointer"
                        title="เลื่อนขึ้น"
                      >
                        <LuArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderingItems.length - 1}
                        onClick={() => handleMoveOrderItem(idx, 1)}
                        className="p-1.5 rounded-lg border border-[#E5E9E7] bg-white text-[#26332F] hover:bg-[#FAFAFA] disabled:opacity-30 cursor-pointer"
                        title="เลื่อนลง"
                      >
                        <LuArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {orderingItems.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOrderItem(idx)}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title="ลบขั้นตอนนี้"
                      >
                        <LuTrash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddOrderItem}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#26332F] hover:underline cursor-pointer pt-1"
                >
                  <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>เพิ่มขั้นตอน</span>
                </button>
              </div>
            )}
          </div>

          {/* คำอธิบายเฉลย */}
          <div>
            <label className="block text-xs font-bold text-[#26332F] mb-1">
              คำอธิบายเฉลย (แสดงให้ผู้เรียนเห็นหลังส่งข้อสอบ)
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="ระบุเหตุผลหรือคำอธิบายประกอบเฉลย..."
              className="w-full rounded-xl border border-[#E5E9E7] px-4 py-2 text-sm outline-none focus:border-[#ABD1C6]"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E9E7]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#6B7773] hover:bg-[#FAFAFA] transition cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#ABD1C6] px-5 py-2.5 text-sm font-bold text-[#26332F] hover:bg-[#9bc3b7] disabled:opacity-50 transition cursor-pointer shadow-2xs"
            >
              {loading ? "กำลังบันทึก..." : initialQuestion ? "บันทึกการแก้ไข" : "เพิ่มข้อสอบ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default QuestionEditorModal;
