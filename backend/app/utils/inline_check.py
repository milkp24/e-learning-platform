import json
import uuid

# =====================================================================
# inline_check.py: คำถามแทรกในบทเรียน (Content ชนิด "check")
# เก็บทั้งข้อเป็น JSON ใน Content.content_data:
#   {
#     "question_type": "multiple_choice" | "true_false" | "short_answer",
#     "question_text": "...",
#     "options": [{"id": "...", "text": "...", "is_correct": bool, "feedback": "..."}],  # ปรนัย / ถูก-ผิด
#     "accepted_answers": ["..."],                                                     # เติมคำ
#     "explanation": "..."                                                             # เฉลยรวม
#   }
# - ผู้เรียนได้รับเฉพาะ learner_view() (ไม่มีข้อที่ถูก คำอธิบาย และคำตอบที่ยอมรับ)
# - ตรวจคำตอบที่ backend เท่านั้นด้วย evaluate_check_answer()
# - ไม่นับคะแนน: ใช้ฝึก และใช้เป็นเงื่อนไข "ตอบครบทุกข้อ" ก่อนกดเรียนจบบท
# =====================================================================

CHECK_CONTENT_TYPE = "check"
CHECK_QUESTION_TYPES = ("multiple_choice", "true_false", "short_answer")
TRUE_FALSE_LABELS = ("ถูก", "ผิด")

MAX_QUESTION_LENGTH = 2000
MAX_OPTION_LENGTH = 500
MAX_FEEDBACK_LENGTH = 1000
MAX_EXPLANATION_LENGTH = 3000
MAX_OPTIONS = 8
MAX_ACCEPTED_ANSWERS = 10


def _text(value, label: str, max_length: int, required: bool = False) -> tuple[str, str]:
    """คืน (ข้อความที่ตัดช่องว่างแล้ว, ข้อความ error)"""
    if value is None:
        value = ""
    if not isinstance(value, str):
        return "", f"{label} ต้องเป็นข้อความ"
    cleaned = value.strip()
    if required and not cleaned:
        return "", f"กรุณากรอก{label}"
    if len(cleaned) > max_length:
        return "", f"{label} ต้องยาวไม่เกิน {max_length:,} ตัวอักษร"
    return cleaned, ""


def _parse(raw) -> dict | None:
    if isinstance(raw, dict):
        return raw
    if not isinstance(raw, str) or not raw.strip():
        return None
    try:
        data = json.loads(raw)
    except (ValueError, TypeError):
        return None
    return data if isinstance(data, dict) else None


def normalize_check_content(raw) -> tuple[bool, str, str]:
    """ตรวจและจัดรูปข้อมูลคำถามแทรกก่อนบันทึก คืน (ผ่านหรือไม่, JSON ที่บันทึก, ข้อความ error)"""
    data = _parse(raw)
    if data is None:
        return False, "", "ข้อมูลคำถามแทรกไม่ถูกต้อง"

    q_type = str(data.get("question_type") or "multiple_choice").strip().lower()
    if q_type not in CHECK_QUESTION_TYPES:
        return False, "", "ชนิดคำถามแทรกต้องเป็น ปรนัย, ถูก/ผิด หรือเติมคำ"

    question_text, err = _text(data.get("question_text"), "โจทย์", MAX_QUESTION_LENGTH, required=True)
    if err:
        return False, "", err
    explanation, err = _text(data.get("explanation"), "คำอธิบายเฉลย", MAX_EXPLANATION_LENGTH)
    if err:
        return False, "", err

    result = {
        "question_type": q_type,
        "question_text": question_text,
        "explanation": explanation,
    }

    if q_type == "short_answer":
        raw_answers = data.get("accepted_answers")
        if not isinstance(raw_answers, list):
            return False, "", "กรุณากรอกคำตอบที่ยอมรับอย่างน้อย 1 คำตอบ"
        answers = []
        for item in raw_answers:
            ans, err = _text(item, "คำตอบที่ยอมรับ", MAX_OPTION_LENGTH)
            if err:
                return False, "", err
            if ans and ans not in answers:
                answers.append(ans)
        if not answers:
            return False, "", "กรุณากรอกคำตอบที่ยอมรับอย่างน้อย 1 คำตอบ"
        if len(answers) > MAX_ACCEPTED_ANSWERS:
            return False, "", f"คำตอบที่ยอมรับได้ไม่เกิน {MAX_ACCEPTED_ANSWERS} คำตอบ"
        result["accepted_answers"] = answers
        return True, json.dumps(result, ensure_ascii=False), ""

    raw_options = data.get("options")
    if not isinstance(raw_options, list):
        raw_options = []

    if q_type == "true_false":
        # ถูก/ผิด: ตัวเลือกคงที่ 2 ข้อเสมอ เลือกได้แค่ว่าข้อไหนถูก
        correct_idx = next(
            (i for i, o in enumerate(raw_options[:2]) if isinstance(o, dict) and o.get("is_correct")),
            None,
        )
        if correct_idx is None:
            return False, "", "กรุณาเลือกว่าคำตอบที่ถูกคือ ถูก หรือ ผิด"
        options = []
        for i, label in enumerate(TRUE_FALSE_LABELS):
            src = raw_options[i] if i < len(raw_options) and isinstance(raw_options[i], dict) else {}
            feedback, err = _text(src.get("feedback"), "คำอธิบายรายตัวเลือก", MAX_FEEDBACK_LENGTH)
            if err:
                return False, "", err
            options.append({
                "id": "true" if i == 0 else "false",
                "text": label,
                "is_correct": i == correct_idx,
                "feedback": feedback,
            })
        result["options"] = options
        return True, json.dumps(result, ensure_ascii=False), ""

    # ปรนัย: 2–8 ตัวเลือก ถูกได้ 1 ข้อ
    options = []
    seen_ids = set()
    for item in raw_options:
        if not isinstance(item, dict):
            return False, "", "ตัวเลือกไม่ถูกต้อง"
        text, err = _text(item.get("text"), "ตัวเลือก", MAX_OPTION_LENGTH)
        if err:
            return False, "", err
        if not text:
            continue  # ข้ามช่องตัวเลือกที่เว้นว่าง
        feedback, err = _text(item.get("feedback"), "คำอธิบายรายตัวเลือก", MAX_FEEDBACK_LENGTH)
        if err:
            return False, "", err
        opt_id = str(item.get("id") or "").strip()[:40]
        if not opt_id or opt_id in seen_ids:
            opt_id = uuid.uuid4().hex[:12]
        seen_ids.add(opt_id)
        options.append({
            "id": opt_id,
            "text": text,
            "is_correct": bool(item.get("is_correct")),
            "feedback": feedback,
        })
    if len(options) < 2:
        return False, "", "คำถามปรนัยต้องมีตัวเลือกอย่างน้อย 2 ข้อ"
    if len(options) > MAX_OPTIONS:
        return False, "", f"คำถามปรนัยมีตัวเลือกได้ไม่เกิน {MAX_OPTIONS} ข้อ"
    correct_count = sum(1 for o in options if o["is_correct"])
    if correct_count != 1:
        return False, "", "กรุณาเลือกคำตอบที่ถูก 1 ข้อ"
    result["options"] = options
    return True, json.dumps(result, ensure_ascii=False), ""


def load_check(raw) -> dict | None:
    """อ่านคำถามแทรกที่บันทึกไว้ (None ถ้าข้อมูลเสีย)"""
    data = _parse(raw)
    if not data or data.get("question_type") not in CHECK_QUESTION_TYPES:
        return None
    return data


def learner_view(raw) -> str:
    """JSON ของคำถามสำหรับผู้เรียน: ตัดข้อที่ถูก คำอธิบาย และคำตอบที่ยอมรับออก"""
    data = load_check(raw)
    if data is None:
        return json.dumps({"question_type": None, "question_text": "", "options": []}, ensure_ascii=False)
    view = {
        "question_type": data["question_type"],
        "question_text": data.get("question_text", ""),
        "options": [
            {"id": o.get("id"), "text": o.get("text", "")}
            for o in data.get("options", [])
            if isinstance(o, dict)
        ],
    }
    return json.dumps(view, ensure_ascii=False)


def _normalize_answer_text(text) -> str:
    """เทียบคำตอบเติมคำแบบไม่สนช่องว่างซ้ำและตัวพิมพ์เล็ก/ใหญ่ (กติกาเดียวกับแบบทดสอบ)"""
    if text is None:
        return ""
    return " ".join(str(text).split()).casefold()


def _hide_solution_if_wrong(result: dict) -> dict:
    """ตอบผิด: ไม่ส่งเฉลย คำใบ้ หรือคำอธิบายกลับไป เพื่อไม่ให้ผู้เรียนอนุมานคำตอบแล้วกดตอบใหม่
    (บอกแค่ว่ายังไม่ผ่าน) ตอบถูกแล้วจึงเห็นคำอธิบายได้"""
    if not result["is_correct"]:
        result.update({"feedback": "", "explanation": "", "correct_option_id": None, "accepted_answers": None})
    return result


def evaluate_check_answer(raw_content, answer: dict | None) -> tuple[dict | None, str]:
    """ตรวจคำตอบคำถามแทรก คืน (ผลตรวจ, ข้อความ error)
    ผลตรวจ: is_correct, selected_option_id, answer_text, feedback (ของตัวเลือกที่เลือก),
            explanation, correct_option_id / accepted_answers
    ตอบผิดจะไม่มี feedback / explanation / เฉลย (ดู _hide_solution_if_wrong)
    """
    data = load_check(raw_content)
    if data is None:
        return None, "คำถามแทรกนี้ข้อมูลไม่สมบูรณ์ กรุณาแจ้งผู้สอน"
    if not isinstance(answer, dict):
        return None, "กรุณาเลือกหรือกรอกคำตอบ"

    q_type = data["question_type"]
    explanation = data.get("explanation") or ""

    if q_type == "short_answer":
        raw_text = answer.get("text_answer")
        if not isinstance(raw_text, str) or not raw_text.strip():
            return None, "กรุณากรอกคำตอบ"
        answer_text = raw_text.strip()[:MAX_OPTION_LENGTH]
        accepted = data.get("accepted_answers") or []
        given = _normalize_answer_text(answer_text)
        is_correct = any(given == _normalize_answer_text(a) for a in accepted)
        return _hide_solution_if_wrong({
            "is_correct": is_correct,
            "selected_option_id": None,
            "answer_text": answer_text,
            "feedback": "",
            "explanation": explanation,
            "correct_option_id": None,
            "accepted_answers": accepted,
        }), ""

    option_id = answer.get("option_id")
    if not option_id:
        return None, "กรุณาเลือกคำตอบ"
    options = [o for o in data.get("options", []) if isinstance(o, dict)]
    selected = next((o for o in options if str(o.get("id")) == str(option_id)), None)
    if not selected:
        return None, "ตัวเลือกที่ส่งมาไม่อยู่ในคำถามนี้"
    correct = next((o for o in options if o.get("is_correct")), None)
    return _hide_solution_if_wrong({
        "is_correct": bool(selected.get("is_correct")),
        "selected_option_id": str(selected.get("id")),
        "answer_text": selected.get("text", ""),
        "feedback": selected.get("feedback") or "",
        "explanation": explanation,
        "correct_option_id": str(correct.get("id")) if correct else None,
        "accepted_answers": None,
    }), ""
