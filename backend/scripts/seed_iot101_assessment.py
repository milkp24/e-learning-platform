# -*- coding: utf-8 -*-
"""
seed_iot101_assessment.py (เดิม) — ตอนนี้เป็นทางลัดไปที่ app.services.iot101_seed_service

Phase 2 ข้อ 5: เนื้อหาคอร์ส IoT 101 และคลังคำถาม 63 ข้อ ย้ายไปอยู่ที่
  app/seed_data/iot101_content.py    (Chapter 0–7, EP, Mission ท้ายบท)
  app/seed_data/iot101_questions.py  (แบบทดสอบท้ายบท)
วิธีที่แนะนำ:  cd backend && flask seed-iot101
หรือ:          cd backend && python scripts/seed_iot101_assessment.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app  # noqa: E402
from app.services.iot101_seed_service import seed_iot101_course  # noqa: E402


def seed_iot101():
    app = create_app()
    with app.app_context():
        summary = seed_iot101_course()
        print(summary)


if __name__ == "__main__":
    seed_iot101()
