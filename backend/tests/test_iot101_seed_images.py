"""B-12: ภาพที่คำถาม IoT 101 อ้างถึงต้องมีอยู่จริง และ seed คัดลอกไปโฟลเดอร์อัปโหลดให้"""
import os
import re
import tempfile
from pathlib import Path

from app import create_app
from app.seed_data import iot101_content
from app.services.iot101_seed_service import ensure_seed_images

SEED_DIR = Path(iot101_content.__file__).resolve().parent
IMAGES_DIR = SEED_DIR / "images"


def referenced_images() -> set[str]:
    names = set()
    for py in SEED_DIR.glob("*.py"):
        names |= set(re.findall(r"/api/v1/media/uploads/([A-Za-z0-9_\-]+\.png)", py.read_text(encoding="utf-8")))
    return names


def test_every_referenced_seed_image_exists():
    refs = referenced_images()
    assert refs, "ไม่พบภาพที่อ้างถึงใน seed"
    missing = sorted(n for n in refs if not (IMAGES_DIR / n).is_file())
    assert missing == []


def test_ensure_seed_images_copies_missing_files_only():
    with tempfile.TemporaryDirectory() as tmp:
        class Cfg:
            TESTING = True
            SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
            SQLALCHEMY_TRACK_MODIFICATIONS = False
            JWT_SECRET_KEY = "test-secret-key-seed-images-0123456789abcdef"
            SECRET_KEY = "test-secret"
            RATELIMIT_ENABLED = False
            UPLOAD_FOLDER = tmp

        app = create_app(Cfg)
        with app.app_context():
            existing = Path(tmp) / "esp32_board.png"
            existing.write_bytes(b"user-replaced")
            copied = ensure_seed_images()
            assert "esp32_board.png" not in copied  # ไม่ทับไฟล์ที่มีอยู่แล้ว
            assert existing.read_bytes() == b"user-replaced"
            for name in referenced_images():
                assert os.path.isfile(os.path.join(tmp, name))
            assert ensure_seed_images() == []  # รันซ้ำไม่คัดลอกซ้ำ
