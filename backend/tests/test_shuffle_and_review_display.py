"""B-01, B-02, B-04 จากการทดสอบหน้าเว็บ 4 ธ.ค. 2569"""
import json
import uuid
from types import SimpleNamespace

from app.utils.shuffle import stable_shuffle
from app.services.quiz.attempts import _ordering_answer_display


def test_stable_shuffle_is_repeatable_per_seed():
    items = list(range(10))
    assert stable_shuffle(items, "u1:q1") == stable_shuffle(items, "u1:q1")
    assert sorted(stable_shuffle(items, "u1:q1")) == items


def test_stable_shuffle_never_returns_correct_order_when_avoiding():
    for n in range(2, 6):
        items = [f"step{i}" for i in range(n)]
        for k in range(200):
            assert stable_shuffle(items, f"seed{k}", avoid=items) != items


def test_stable_shuffle_spreads_correct_answer_position():
    # ตัวเลือกที่ถูกไม่ควรอยู่ตำแหน่งแรกเสมอ
    positions = {stable_shuffle(["A", "B", "C", "D"], f"user:{k}").index("A") for k in range(50)}
    assert len(positions) > 1


def test_ordering_answer_display_maps_ids_to_text():
    opts = [SimpleNamespace(option_id=uuid.uuid4(), option_text=t, image_url=None) for t in ["ก", "ข", "ค"]]
    ids = [str(o.option_id) for o in reversed(opts)]
    assert _ordering_answer_display(ids, opts) == ["ค", "ข", "ก"]
    assert _ordering_answer_display(json.dumps(ids), opts) == ["ค", "ข", "ก"]
    assert _ordering_answer_display(",".join(ids), opts) == ["ค", "ข", "ก"]
    assert _ordering_answer_display(None, opts) is None
