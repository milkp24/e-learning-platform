"""
สลับลำดับตัวเลือกให้ผู้เรียน (B-01, B-02 จากการทดสอบหน้าเว็บ 4 ธ.ค. 2569)

- ใช้ seed คงที่ (เช่น ผู้ใช้ + คำถาม) ลำดับจึงเหมือนเดิมเมื่อโหลดหน้าใหม่ระหว่างทำ
  แต่ผู้เรียนแต่ละคนเห็นลำดับไม่เหมือนกัน
- ถ้าส่ง `avoid` มา (ลำดับที่ถูก) จะไม่คืนลำดับที่ตรงกับเฉลยพอดี
"""
import hashlib
import random


def stable_shuffle(items, seed, avoid=None):
    out = list(items)
    if len(out) < 2:
        return out
    digest = hashlib.sha256(str(seed).encode("utf-8")).hexdigest()
    random.Random(int(digest[:16], 16)).shuffle(out)
    if avoid is not None and out == list(avoid):
        # เลื่อนไป 1 ตำแหน่ง ลำดับจะไม่ตรงกับเฉลยแน่นอนเมื่อมีตั้งแต่ 2 ตัวขึ้นไป
        out = out[1:] + out[:1]
    return out
