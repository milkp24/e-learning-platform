"""ไอคอนคอร์ส (courses.icon): ค่าว่าง = ค่าเริ่มต้น, ต้องอยู่ใน COURSE_ICONS"""
import pytest

from app.models.classroom import COURSE_ICONS
from app.services.classroom_service import ClassroomService, ClassroomServiceError


@pytest.mark.parametrize("raw", [None, "", "   "])
def test_empty_icon_means_default(raw):
    assert ClassroomService.clean_icon(raw) is None


def test_valid_icon_is_normalized():
    assert ClassroomService.clean_icon(" Code ") == "code"
    for key in COURSE_ICONS:
        assert ClassroomService.clean_icon(key) == key


def test_unknown_icon_rejected():
    with pytest.raises(ClassroomServiceError) as exc:
        ClassroomService.clean_icon("rocket")
    assert exc.value.status_code == 400
