// ======================================================
// inlineCheck.js — ตัวช่วยคำถามแทรกในบทเรียน (Content ชนิด "check")
// รูปแบบข้อมูลตรงกับ backend/app/utils/inline_check.py
// ======================================================

export const CHECK_QUESTION_TYPES = [
  { value: "multiple_choice", label: "ปรนัย (เลือก 1 ข้อ)" },
  { value: "true_false", label: "ถูก / ผิด" },
  { value: "short_answer", label: "เติมคำ" },
];

export const CHECK_TYPE_LABELS = {
  multiple_choice: "ปรนัย",
  true_false: "ถูก / ผิด",
  short_answer: "เติมคำ",
};

export function parseCheck(raw) {
  if (!raw) return null;
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!data || !CHECK_TYPE_LABELS[data.question_type]) return null;
  return {
    ...data,
    question_text: data.question_text || "",
    options: Array.isArray(data.options) ? data.options : [],
  };
}

// ข้อมูลฝั่งผู้สอนมีเฉลยติดมาด้วย (ผู้เรียนได้รับแค่โจทย์และตัวเลือก)
export function hasAnswerKey(question) {
  if (!question) return false;
  if (Array.isArray(question.accepted_answers)) return true;
  return question.options.some((o) => typeof o.is_correct === "boolean");
}

const normalize = (text) => String(text ?? "").trim().split(/\s+/).join(" ").toLowerCase();

// ตรวจในหน้าเว็บ (ใช้เฉพาะหน้าดูตัวอย่างของผู้สอน) ผลรูปแบบเดียวกับ API
export function gradeLocally(question, payload) {
  const explanation = question.explanation || "";
  if (question.question_type === "short_answer") {
    const accepted = question.accepted_answers || [];
    const given = normalize(payload.text_answer);
    return {
      is_correct: accepted.some((a) => normalize(a) === given),
      selected_option_id: null,
      answer_text: payload.text_answer,
      feedback: "",
      explanation,
      correct_option_id: null,
      accepted_answers: accepted,
    };
  }
  const selected = question.options.find((o) => String(o.id) === String(payload.option_id));
  const correct = question.options.find((o) => o.is_correct);
  return {
    is_correct: Boolean(selected?.is_correct),
    selected_option_id: selected ? String(selected.id) : null,
    answer_text: selected?.text || "",
    feedback: selected?.feedback || "",
    explanation,
    correct_option_id: correct ? String(correct.id) : null,
    accepted_answers: null,
  };
}
