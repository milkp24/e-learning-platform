# -*- coding: utf-8 -*-
# =====================================================================
# iot101_content.py — เนื้อหาคอร์ส IoT 101 "ภารกิจปลุกเมืองให้ฉลาด"
# Phase 2 ข้อ 5 (UAT-045): ย้าย IoT 101 จาก Mock Data เข้าระบบคอร์สจริง
# อ้างอิง: เอกสารออกแบบโครงสร้างหลักสูตร IoT 101 (Chapter 0–7)
#
# โครงสร้างในระบบ
#   Course  = IoT 101
#   Chapter / Lesson = Chapter 0–7 (บทเรียนละ 1 Chapter ปลดล็อกตามลำดับ)
#   Episode = EP แต่ละตอน (เนื้อหา 10 ส่วนตามแบบมาตรฐานของเอกสาร)
#   Exercise = "Mission Chapter N" ภารกิจท้ายบท (เรียงลำดับ / จับคู่ / ภารกิจออกแบบ)
#   Quiz    = แบบทดสอบท้ายบทจากคลังคำถามเดิม (scripts/seed_iot101_assessment.py)
#
# ทุก EP ใช้ส่วนเนื้อหาตามแบบมาตรฐานของเอกสาร: Story, Problem, Knowledge from Previous EP,
# New Component, Capability, Limitation, Architecture, Interactive Activity, Simulation,
# Unlock / Next Problem (ส่วนที่ EP นั้นไม่มีจะไม่แสดง)
# =====================================================================

COURSE = {
    "title": "IoT 101 — ภารกิจปลุกเมืองให้ฉลาด",
    "description": (
        "เรียนรู้ IoT ผ่านเรื่องราว การประกอบระบบ และภารกิจแบบขั้นบันได "
        "ผู้เรียนเป็นคู่หูของ \"ไอโอ\" เปลี่ยน \"สวนเรียนรู้แห่งเมืองนาวา\" ให้เป็นพื้นที่อัจฉริยะ "
        "ตั้งแต่ Sensor, Controller, Network, MQTT, Platform, Database, Dashboard, Automation จนถึง AI "
        "จบแล้วมองปัญหาแล้วคิดเป็นโครงสร้างระบบ IoT ได้ด้วยตัวเอง"
    ),
    "category": "IoT & Smart Technology",
}

# ลำดับความสามารถ (Skill Tree) ตามเอกสารหัวข้อ 12.8
SKILLS = [
    ("SENSE", "รับรู้: แปลงเหตุการณ์ในโลกจริงเป็นข้อมูลด้วย Sensor"),
    ("PROCESS", "คิด: Controller อ่านค่าและตัดสินใจด้วย Logic"),
    ("ACT", "ลงมือทำ: สั่ง Actuator ผ่าน Relay"),
    ("CONNECT", "สื่อสาร: ส่งข้อมูลผ่าน Network และ MQTT"),
    ("COLLECT", "จดจำ: เก็บข้อมูลบน Platform และ Database"),
    ("VISUALIZE", "มองเห็น: แสดงข้อมูลบน Dashboard"),
    ("AUTOMATE", "ตัดสินใจเอง: Rule, Automation และ Notification"),
    ("ANALYZE", "เรียนรู้: วิเคราะห์ข้อมูลย้อนหลัง Pattern และ Anomaly"),
    ("CREATE", "สร้าง: ออกแบบระบบ IoT จากปัญหาได้ด้วยตัวเอง"),
]


def ep(code, title, **sections):
    """สร้างข้อมูล 1 Episode (ส่วนที่ไม่ส่งมาจะไม่แสดง)"""
    return {"code": code, "title": title, **sections}


CHAPTERS = [
    # =================================================================
    # CHAPTER 0
    # =================================================================
    {
        "seq": 0,
        "title": "Chapter 0: ภารกิจเริ่มต้น",
        "description": "เกิดอะไรขึ้นที่สวนเรียนรู้? ก่อนสร้าง IoT ต้องเริ่มจากปัญหา",
        "skills": [],
        "state": "ยังไม่มีระบบ มีแต่ปัญหา",
        "episodes": [
            ep(
                "EP.0.1", "วันที่ทุกอย่างผิดปกติ",
                story=(
                    "ไอโอมาถึง <b>สวนเรียนรู้แห่งเมืองนาวา</b> พื้นที่ทดลองของชุมชนที่มีสวนต้นไม้ ระบบรดน้ำ ถังเก็บน้ำ "
                    "ห้องเรียน อาคารกิจกรรม ไฟส่องสว่าง และเครื่องปรับอากาศ แต่วันนี้ทุกอย่างดูผิดปกติ: "
                    "ต้นไม้บางส่วนเหี่ยว ไฟเปิดทิ้งไว้ ห้องเรียนร้อน ถังน้ำใกล้หมด และระบบรดน้ำทำงานโดยไม่มีใครรู้ว่าทำงานเมื่อไร"
                ),
                problem=(
                    "ทุกระบบทำงานแยกกัน เจ้าหน้าที่ต้องเดินตรวจเองทุกจุด ไม่รู้ว่าดินแห้งหรือไม่ อุณหภูมิสูงผิดปกติหรือไม่ "
                    "น้ำในถังเหลือเท่าไร ไม่มีข้อมูลย้อนหลัง และไม่รู้ว่าปัญหาเกิดจากส่วนไหนของระบบ"
                ),
                activity=(
                    "สำรวจสวนผ่านแผนที่: กดดูทีละจุด (ต้นไม้ ถังน้ำ ห้องเรียน ระบบไฟ ระบบรดน้ำ) "
                    "แล้วตอบคำถามว่า <b>\"เราต้องการรู้อะไร?\"</b> เช่น ต้นไม้เหี่ยว → ความชื้นในดิน อุณหภูมิ ปริมาณน้ำ"
                ),
                unlock=(
                    "สิ่งที่ได้เรียนรู้: IoT ไม่ได้เริ่มจากการซื้อ Sensor แต่เริ่มจาก "
                    "<b>Problem → Information Need</b> (ปัญหา → ข้อมูลที่ต้องรู้)"
                ),
            ),
            ep(
                "EP.0.2", "ถ้าสิ่งของรับรู้ได้",
                story="ไอโอถามว่า \"ถ้าสวนสามารถบอกเราได้เองว่าเกิดอะไรขึ้น จะเป็นอย่างไร?\"",
                new_component=(
                    "แนวคิดความสามารถของระบบ IoT (ยังไม่ลงรายละเอียดอุปกรณ์): "
                    "<b>รับรู้ → คิด → สื่อสาร → จดจำ → แสดงผล → ตัดสินใจ → ลงมือทำ</b>"
                ),
                architecture="ดินแห้ง\n  ↓\nตรวจพบ\n  ↓\nตัดสินใจ\n  ↓\nเปิดน้ำ",
                activity="เกม: ได้รับเหตุการณ์ \"ดินแห้ง\" แล้วเรียงลำดับว่าระบบควรทำอะไรต่อจนถึงการเปิดน้ำ",
                unlock="เข้าใจภาพรวมว่าระบบอัจฉริยะต้องทำอะไรได้บ้าง ขั้นต่อไปคือดูว่าแต่ละความสามารถอยู่ตรงไหนของระบบ",
            ),
            ep(
                "EP.0.3", "พิมพ์เขียวระบบ",
                story="ไอโอกางพิมพ์เขียวระบบที่ยังว่างเปล่า มีแค่ \"โลกจริง\" ที่ต้นทาง และ \"Action\" ที่ปลายทาง",
                architecture="โลกจริง\n  ↓\n???\n  ↓\n???\n  ↓\n???\n  ↓\n???\n  ↓\nAction",
                activity=(
                    "พิมพ์เขียวนี้คือ <b>แผนที่การเรียนทั้งหลักสูตร</b> ตอนนี้ผู้เรียนยังเติมช่องว่างไม่ได้ "
                    "ทุกครั้งที่เรียนจบหนึ่ง Chapter ช่องว่างจะถูกเติมทีละส่วน (ดู \"พิมพ์เขียวระบบของฉัน\" ในหน้าคอร์ส)"
                ),
                unlock="เริ่มภารกิจ Chapter 1: มอบประสาทสัมผัสให้เมือง",
            ),
        ],
        "mission": {
            "title": "Mission Chapter 0: สำรวจปัญหาของสวนเรียนรู้",
            "description": "ระบุปัญหาของสวนและข้อมูลที่ต้องรู้ ก่อนเลือกอุปกรณ์ใด ๆ",
            "activities": [
                {
                    "type": "matching", "title": "ปัญหา → ข้อมูลที่ต้องรู้", "score": 40,
                    "instruction": "จับคู่ปัญหาที่พบในสวนกับข้อมูลที่ต้องรู้เพื่อแก้ปัญหานั้น",
                    "explanation": "IoT เริ่มจาก Problem → Information Need ก่อนเลือก Sensor",
                    "pairs": [
                        {"left": "ต้นไม้เหี่ยว", "right": "ความชื้นในดิน"},
                        {"left": "ถังน้ำใกล้หมด", "right": "ระดับน้ำในถัง"},
                        {"left": "ไฟเปิดทิ้งไว้ในห้องว่าง", "right": "มีคนอยู่ในห้องหรือไม่"},
                        {"left": "ห้องเรียนร้อน", "right": "อุณหภูมิในห้อง"},
                    ],
                },
                {
                    "type": "ordering", "title": "เหตุการณ์ดินแห้ง", "score": 40,
                    "instruction": "เรียงลำดับสิ่งที่ระบบอัจฉริยะควรทำเมื่อดินแห้ง",
                    "explanation": "ระบบต้องรับรู้ก่อน แล้วจึงตัดสินใจและลงมือทำ",
                    "items": ["ดินแห้ง", "ตรวจพบ", "ตัดสินใจ", "เปิดน้ำ"],
                },
                {
                    "type": "mission", "title": "ปัญหาที่เราจะแก้", "score": 20, "mission_type": "analysis",
                    "instruction": "เลือก 1 ปัญหาในสวน แล้วเขียนว่าต้องรู้ข้อมูลอะไรบ้าง และรู้แล้วจะช่วยอะไร",
                    "goal": "เขียน Problem → Information Need ได้ด้วยตัวเอง",
                    "requirements": ["ระบุปัญหา 1 ข้อ", "ระบุข้อมูลที่ต้องรู้อย่างน้อย 2 อย่าง", "อธิบายว่าข้อมูลช่วยแก้ปัญหาอย่างไร"],
                },
            ],
        },
    },
    # =================================================================
    # CHAPTER 1
    # =================================================================
    {
        "seq": 1,
        "title": "Chapter 1: มอบประสาทสัมผัสให้เมือง",
        "description": "สิ่งของจะรู้ว่าเกิดอะไรขึ้นได้อย่างไร? เรียนรู้ Sensor และการแปลงโลกจริงเป็นข้อมูล",
        "skills": ["SENSE"],
        "state": "สวน \"รับรู้ได้\" แต่ยัง \"คิดไม่ได้\"",
        "episodes": [
            ep(
                "EP.1.1", "ต้นไม้กำลังบอกอะไรเรา",
                problem="ต้นไม้เหี่ยว แต่เราไม่รู้ว่าเพราะอะไร",
                new_component="<b>Soil Moisture Sensor</b> (เซนเซอร์วัดความชื้นในดิน)",
                capability="ตรวจความชื้นในดิน และแปลงสภาพทางกายภาพให้เป็นค่าข้อมูล เช่น 20%, 45%, 75%",
                limitation="Sensor ไม่รู้ว่า \"ต้นไม้กำลังจะตาย\" มันรู้แค่ค่าที่วัดได้",
                architecture="Soil\n  ↓\nSoil Moisture Sensor\n  ↓\nMoisture Data",
                activity=(
                    "ลาก Sensor ไปติดตั้งในตำแหน่งต่าง ๆ: ติดที่ใบไม้ (ผิด) ติดที่ถังน้ำ (ผิด) "
                    "ติดในดินบริเวณราก (ถูก)"
                ),
                simulation="ดินแห้ง → ค่าลดลง / เติมน้ำ → ค่าเพิ่มขึ้น",
                unlock="ปลดล็อกความสามารถ: <b>วัดความชื้นในดิน</b>",
            ),
            ep(
                "EP.1.2", "ทำไมวันนี้ร้อนจัง",
                story="ต้นไม้บางบริเวณเหี่ยวทั้งที่ดินมีน้ำ จึงเกิดคำถามใหม่ว่า \"มีปัจจัยอื่นหรือไม่?\"",
                previous="ใช้ค่าความชื้นในดินจาก EP.1.1 เพื่อตัดเรื่องดินแห้งออกไป",
                new_component="<b>Temperature Sensor</b> และ <b>Humidity Sensor</b> หรือ Sensor แบบรวม เช่น DHT",
                capability="วัดอุณหภูมิ และความชื้นในอากาศ",
                limitation=(
                    "ต้องแยกให้ออกว่า <b>Soil Moisture ≠ Humidity</b> "
                    "(ความชื้นในดิน กับ ความชื้นในอากาศ เป็นคนละค่ากัน)"
                ),
                architecture="Environment\n  ↓\nTemperature / Humidity Sensor\n  ↓\nData",
                activity="เกม: จับคู่ Sensor กับสิ่งที่วัด",
                unlock="ปลดล็อกความสามารถ: <b>วัดอุณหภูมิและความชื้นอากาศ</b>",
            ),
            ep(
                "EP.1.3", "มีใครอยู่ในห้องไหม",
                problem="ไฟและแอร์เปิดทั้งที่ห้องไม่มีคน",
                new_component="<b>Motion Sensor / PIR</b>",
                capability="ตรวจการเคลื่อนไหว แล้วให้ค่าเป็นสถานะ เช่น Motion = 1, No Motion = 0",
                limitation=(
                    "Motion Sensor ไม่ได้รู้ว่า \"เป็นใคร\" และถ้าคนนั่งนิ่ง ๆ อาจตรวจไม่พบ "
                    "นำไปสู่ความต่างระหว่าง <b>Motion Detection</b> กับ <b>Presence Detection</b>"
                ),
                architecture="Person Movement\n  ↓\nMotion Sensor\n  ↓\nState (0 / 1)",
                unlock="ปลดล็อกความสามารถ: <b>ตรวจการเคลื่อนไหว</b>",
            ),
            ep(
                "EP.1.4", "น้ำในถังเหลือเท่าไร",
                problem="ปั๊มน้ำอาจทำงานทั้งที่ถังใกล้หมด",
                new_component="<b>Water Level Sensor</b> หรือ <b>Ultrasonic Sensor</b>",
                capability="วัดระดับน้ำในถัง",
                limitation=(
                    "ปัญหาเดียวใช้ Sensor ได้หลายแบบ ต้องเลือกตาม ระยะ ราคา ความแม่นยำ และสภาพแวดล้อม"
                ),
                architecture="Water Tank\n  ↓\nWater Level Sensor\n  ↓\nLevel Data",
                unlock="ปลดล็อกความสามารถ: <b>วัดระดับน้ำ</b>",
            ),
            ep(
                "EP.1.5", "เลือกประสาทสัมผัสให้ถูก",
                previous="ใช้ Sensor ทั้งหมดที่รู้จักใน Chapter นี้: Soil Moisture, Temperature, Humidity, Motion, Water Level, Light",
                activity=(
                    "รับภารกิจหลายข้อ เช่น \"อยากรู้ว่าดินแห้งหรือไม่\" \"อยากรู้ว่ามีคนเดินผ่านหรือไม่\" "
                    "\"อยากรู้ว่าแสงในพื้นที่เพียงพอหรือไม่\" แล้วเลือก <b>Sensor → Measurement → Problem</b> ให้ถูกต้อง"
                ),
                architecture="Physical World\n  ↓\nSensors\n  ↓\nRaw Data",
                unlock="ตอนนี้สวน <b>\"รับรู้ได้\"</b> แต่ยัง <b>\"คิดไม่ได้\"</b> → Chapter 2",
            ),
        ],
        "mission": {
            "title": "Mission Chapter 1: ติดตั้งระบบ Sensor ทั้งสวน",
            "description": "เลือก Sensor ให้ตรงกับสิ่งที่ต้องวัดในแต่ละจุดของสวน",
            "activities": [
                {
                    "type": "matching", "title": "Sensor กับสิ่งที่วัด", "score": 40,
                    "instruction": "จับคู่ Sensor กับค่าที่วัดได้",
                    "explanation": "Soil Moisture วัดความชื้นในดิน ส่วน Humidity วัดความชื้นในอากาศ เป็นคนละค่ากัน",
                    "pairs": [
                        {"left": "Soil Moisture Sensor", "right": "ความชื้นในดิน"},
                        {"left": "Humidity Sensor", "right": "ความชื้นในอากาศ"},
                        {"left": "Temperature Sensor", "right": "อุณหภูมิ"},
                        {"left": "PIR / Motion Sensor", "right": "การเคลื่อนไหว"},
                        {"left": "Water Level Sensor", "right": "ระดับน้ำในถัง"},
                        {"left": "Light Sensor", "right": "ความสว่างของแสง"},
                    ],
                },
                {
                    "type": "matching", "title": "ปัญหา → Sensor", "score": 30,
                    "instruction": "เลือก Sensor ที่เหมาะกับแต่ละภารกิจ",
                    "explanation": "เริ่มจากปัญหา แล้วจึงเลือก Sensor ที่วัดข้อมูลที่ต้องรู้",
                    "pairs": [
                        {"left": "อยากรู้ว่าดินแห้งหรือไม่", "right": "Soil Moisture Sensor"},
                        {"left": "อยากรู้ว่ามีคนเดินผ่านหรือไม่", "right": "PIR / Motion Sensor"},
                        {"left": "อยากรู้ว่าแสงในพื้นที่เพียงพอหรือไม่", "right": "Light Sensor"},
                    ],
                },
                {
                    "type": "ordering", "title": "เส้นทางข้อมูลของ Sensor", "score": 15,
                    "instruction": "เรียงลำดับจากโลกจริงจนได้ข้อมูล",
                    "explanation": "Sensor แปลงสิ่งที่เกิดขึ้นจริงให้เป็นข้อมูลดิบ",
                    "items": ["Physical World", "Sensors", "Raw Data"],
                },
                {
                    "type": "mission", "title": "วางผังติดตั้ง Sensor", "score": 15, "mission_type": "design",
                    "instruction": "เลือก 3 จุดในสวน แล้วระบุว่าจะติด Sensor อะไร ตรงไหน และวัดค่าอะไร",
                    "goal": "เลือก Sensor และตำแหน่งติดตั้งให้ตรงกับปัญหา",
                    "requirements": ["ระบุ 3 จุดติดตั้ง", "ระบุชนิด Sensor ของแต่ละจุด", "อธิบายว่าทำไมต้องติดตำแหน่งนั้น"],
                },
            ],
        },
    },
    # =================================================================
    # CHAPTER 2
    # =================================================================
    {
        "seq": 2,
        "title": "Chapter 2: สร้างสมองและการตอบสนอง",
        "description": "ใครจะอ่านค่าจาก Sensor และสั่งให้อุปกรณ์ทำงาน? เรียนรู้ Controller, Logic และ Actuator",
        "skills": ["PROCESS", "ACT"],
        "state": "รับรู้ → คิด → ตอบสนอง แต่ยังมองจากที่อื่นไม่ได้",
        "episodes": [
            ep(
                "EP.2.1", "ใครจะอ่านค่าจาก Sensor",
                story="ตอนนี้มีข้อมูลแล้ว เช่น Moisture = 18, Temperature = 35, Motion = 0 แต่ Sensor ทำอะไรต่อเองไม่ได้",
                previous="ค่าที่ได้จาก Sensor ทุกตัวใน Chapter 1",
                new_component="<b>Microcontroller</b> (ใช้ ESP32 เป็นตัวอย่าง)",
                capability="รับ Input, อ่านค่า Sensor, ประมวลผล, ทำ Logic, ส่ง Output และเชื่อมต่อ Network",
                architecture="Sensor\n  ↓\nESP32",
                activity="ลากสายจาก Sensor ไปยัง Controller พร้อมรู้จัก Input Pin, Power และ Ground (ไม่ลงลึก Electronics)",
                unlock="ปลดล็อกความสามารถ: <b>มีสมองอ่านค่า Sensor</b>",
            ),
            ep(
                "EP.2.2", "Input และ Output",
                new_component="มอง ESP32 เป็น <b>ศูนย์กลาง</b>: ด้านซ้ายคือ Input ด้านขวาคือ Output",
                capability="Input เช่น Sensor, Button / Output เช่น LED, Relay, Buzzer",
                architecture="Input (Sensor, Button)\n  ↓\nESP32\n  ↓\nOutput (LED, Relay, Buzzer)",
                activity="เกม: ลากอุปกรณ์เข้าฝั่ง Input หรือ Output ให้ถูก",
            ),
            ep(
                "EP.2.3", "สอนสมองให้เข้าใจข้อมูล",
                problem="Sensor ส่ง Moisture = 18% มา แต่ ESP32 ต้องตีความว่าค่านี้หมายถึงอะไร",
                new_component="<b>Threshold</b>, <b>Condition</b> และ <b>IF / THEN</b> เบื้องต้น",
                architecture="IF Moisture < 30\nTHEN Dry",
                simulation="ลองเปลี่ยน Threshold เป็น 20, 30, 40 แล้วดูว่าผลการตัดสินใจเปลี่ยนอย่างไร",
                unlock="ปลดล็อกความสามารถ: <b>ตีความข้อมูลด้วยเงื่อนไข</b>",
            ),
            ep(
                "EP.2.4", "รู้แล้วแต่ยังทำอะไรไม่ได้",
                problem="ระบบรู้ว่า \"ดินแห้ง\" แต่ต้นไม้ยังไม่ได้รับน้ำ",
                new_component="<b>Relay</b> และ <b>Pump</b>",
                capability="Relay ทำหน้าที่เป็นสวิตช์ควบคุมอุปกรณ์กำลังสูงกว่า Controller",
                limitation="ESP32 ไม่ควรขับ Pump โดยตรง จึงต้องมี Relay หรือ Driver",
                architecture="Sensor\n  ↓\nESP32\n  ↓\nRelay\n  ↓\nPump",
                unlock="ปลดล็อกความสามารถ: <b>สั่งอุปกรณ์ในโลกจริง</b>",
            ),
            ep(
                "EP.2.5", "วงจรการตอบสนอง",
                simulation=(
                    "Moisture = 45% (Pump OFF) → ความชื้นลดลงเหลือ 25% → ESP32 ตรวจเงื่อนไข → Relay ON → Pump ON "
                    "→ ความชื้นเพิ่มเป็น 35% → Pump OFF"
                ),
                architecture="Physical World\n  ↓\nSensor\n  ↓\nESP32\n  ↓\nLogic\n  ↓\nRelay\n  ↓\nPump",
                activity="สังเกต <b>Feedback Loop</b> แบบง่าย: ผลของการกระทำย้อนกลับมาเปลี่ยนค่าที่ Sensor วัดได้",
                unlock="ตอนนี้ระบบ <b>รับรู้ → คิด → ตอบสนอง</b> แต่ยังมองจากที่อื่นไม่ได้ → Chapter 3",
            ),
        ],
        "mission": {
            "title": "Mission Chapter 2: ประกอบระบบรดน้ำต้นไม้พื้นฐาน",
            "description": "ต่อ Sensor → ESP32 → Logic → Relay → Pump ให้รดน้ำเองเมื่อดินแห้ง",
            "activities": [
                {
                    "type": "ordering", "title": "ต่อระบบรดน้ำ", "score": 35,
                    "instruction": "เรียงลำดับองค์ประกอบของระบบรดน้ำจากโลกจริงจนถึงปั๊ม",
                    "explanation": "ESP32 ไม่ขับปั๊มโดยตรง ต้องผ่าน Relay",
                    "items": ["Physical World", "Sensor", "ESP32", "Logic", "Relay", "Pump"],
                },
                {
                    "type": "matching", "title": "Input หรือ Output", "score": 30,
                    "instruction": "จับคู่อุปกรณ์กับฝั่งของ ESP32",
                    "explanation": "Input ส่งข้อมูลเข้า Controller ส่วน Output รับคำสั่งจาก Controller",
                    "pairs": [
                        {"left": "Soil Moisture Sensor", "right": "Input"},
                        {"left": "Button", "right": "Input"},
                        {"left": "LED", "right": "Output"},
                        {"left": "Relay", "right": "Output"},
                        {"left": "Buzzer", "right": "Output"},
                    ],
                },
                {
                    "type": "ordering", "title": "วงจรการตอบสนอง (Feedback Loop)", "score": 20,
                    "instruction": "เรียงลำดับเหตุการณ์เมื่อดินแห้งจนปั๊มปิดเอง",
                    "explanation": "ค่าความชื้นที่เพิ่มขึ้นย้อนกลับมาทำให้เงื่อนไขไม่เป็นจริง ปั๊มจึงปิด",
                    "items": [
                        "ความชื้นลดลงเหลือ 25%",
                        "ESP32 ตรวจเงื่อนไข",
                        "Relay ON และ Pump ON",
                        "ความชื้นเพิ่มเป็น 35%",
                        "Pump OFF",
                    ],
                },
                {
                    "type": "mission", "title": "ตั้งเงื่อนไขรดน้ำ", "score": 15, "mission_type": "design",
                    "instruction": "เขียนเงื่อนไข IF / THEN ของระบบรดน้ำ และอธิบายว่าเลือก Threshold เท่าไรเพราะอะไร",
                    "goal": "ใช้ Threshold และ Condition ควบคุมอุปกรณ์ได้",
                    "requirements": ["เขียนเงื่อนไขเปิดปั๊ม", "เขียนเงื่อนไขปิดปั๊ม", "ให้เหตุผลการเลือก Threshold"],
                },
            ],
        },
    },
    # =================================================================
    # CHAPTER 3
    # =================================================================
    {
        "seq": 3,
        "title": "Chapter 3: ทำให้ข้อมูลเดินทาง",
        "description": "ถ้าไม่ได้อยู่ที่สวนจะรู้ค่าได้อย่างไร? เรียนรู้ Connectivity และ MQTT",
        "skills": ["CONNECT"],
        "state": "สวน \"พูดได้\" แต่ข้อมูลยังไม่มีที่อยู่",
        "episodes": [
            ep(
                "EP.3.1", "ถ้าไอโอไม่ได้อยู่ที่สวน",
                story="ไอโอออกจากสวนไปทำธุระ แล้วสงสัยว่า \"เราจะรู้ค่า Moisture ตอนนี้ได้อย่างไร?\"",
                previous="ระบบรดน้ำจาก Chapter 2 ทำงานได้ แต่ดูค่าได้เฉพาะตอนอยู่ที่สวน",
                new_component="<b>Connectivity</b>: การทำให้ข้อมูลเดินทางออกจากอุปกรณ์",
                unlock="ต่อไปจะเปรียบเทียบเทคโนโลยีเชื่อมต่อแต่ละแบบ",
            ),
            ep(
                "EP.3.2", "Bluetooth / BLE",
                story="ไอโออยู่ใกล้ต้นไม้และอยากดูค่าผ่านมือถือ",
                new_component="<b>Bluetooth / BLE</b>",
                capability="เชื่อมระยะใกล้ ใช้พลังงานต่ำ เชื่อมกับมือถือได้",
                limitation="ระยะจำกัด ไม่เหมาะกับการดูข้อมูลจากที่ไกล (Remote Monitoring)",
                simulation="มือถืออยู่ใกล้ → Connected / เดินออกไปไกล → Disconnected",
            ),
            ep(
                "EP.3.3", "Wi-Fi",
                problem="ต้องการดูข้อมูลจากสำนักงาน",
                new_component="<b>Wi-Fi</b>",
                capability="เชื่อมอุปกรณ์เข้าสู่ Network / Internet",
                limitation="ต้องมี Access Point พื้นที่ครอบคลุมจำกัด และบางกรณีใช้พลังงานมากกว่า BLE",
                architecture="Sensor\n  ↓\nESP32\n  ↓\nWi-Fi Router",
            ),
            ep(
                "EP.3.4", "พื้นที่ที่ Wi-Fi ไปไม่ถึง",
                problem="พื้นที่สวนด้านนอกอยู่ไกลเกินระยะ Wi-Fi",
                new_component="<b>LoRa / LoRaWAN</b> และ <b>4G / 5G</b>",
                capability="เปรียบเทียบด้วย ระยะ, Bandwidth, พลังงาน, โครงสร้างพื้นฐาน และค่าใช้จ่าย",
                activity="เกม: เลือก Network ให้แต่ละสถานการณ์ เช่น Sensor กลางสวนไกล, Camera Streaming, Wearable, Smart Meter",
            ),
            ep(
                "EP.3.5", "เลือก Connectivity ให้เหมาะ",
                new_component=(
                    "ไม่ถามว่า \"อะไรดีที่สุด\" แต่ถามว่า <b>\"อะไรเหมาะกับโจทย์\"</b> "
                    "ปัจจัยที่ใช้ตัดสินใจ: Distance, Power, Data Size, Speed, Cost, Infrastructure"
                ),
                activity="วิเคราะห์โจทย์แล้วเลือกเทคโนโลยีพร้อมให้เหตุผลจากปัจจัยข้างต้น",
            ),
            ep(
                "EP.3.6", "เครื่องจักรส่งข้อความอย่างไร",
                problem="อุปกรณ์เชื่อม Network ได้แล้ว แต่ยังต้องมีรูปแบบการส่งข้อมูล",
                new_component=(
                    "<b>MQTT</b> เปรียบเหมือนระบบส่งข้อความ: Sensor = ผู้ส่ง (Publisher), Broker = ศูนย์กลางรับส่ง, "
                    "Dashboard = ผู้รับ (Subscriber) และใช้ <b>Topic</b> เป็นที่อยู่ของข้อความ เช่น <code>garden/zone1/moisture</code>"
                ),
                architecture="Sensor\n  ↓\nESP32\n  ↓\nConnectivity\n  ↓\nMQTT (Publish → Broker → Subscribe)",
                activity="ลากข้อความ \"18%\" จาก Sensor ไปที่ Topic แล้วให้ Dashboard Subscribe Topic นั้น",
                unlock="ตอนนี้สวน <b>\"พูดได้\"</b> แต่คำถามคือ <b>\"ข้อมูลจะไปอยู่ที่ไหน?\"</b> → Chapter 4",
            ),
        ],
        "mission": {
            "title": "Mission Chapter 3: สร้างเส้นทางการสื่อสาร",
            "description": "เลือกเทคโนโลยีเชื่อมต่อให้เหมาะกับโจทย์ และส่งข้อมูลผ่าน MQTT",
            "activities": [
                {
                    "type": "matching", "title": "เลือก Network ให้สถานการณ์", "score": 35,
                    "instruction": "จับคู่สถานการณ์กับเทคโนโลยีเชื่อมต่อที่เหมาะที่สุด",
                    "explanation": "ไม่มีเทคโนโลยีที่ดีที่สุดทุกกรณี ต้องดูระยะ พลังงาน ขนาดข้อมูล และโครงสร้างพื้นฐาน",
                    "pairs": [
                        {"left": "ดูค่าผ่านมือถือขณะยืนข้างต้นไม้", "right": "Bluetooth / BLE"},
                        {"left": "ดูข้อมูลจากสำนักงานในอาคาร", "right": "Wi-Fi"},
                        {"left": "Sensor กลางสวนไกล ใช้แบตเตอรี่นาน", "right": "LoRa / LoRaWAN"},
                        {"left": "กล้องส่งวิดีโอจากพื้นที่ไม่มี Wi-Fi", "right": "4G / 5G"},
                    ],
                },
                {
                    "type": "matching", "title": "บทบาทใน MQTT", "score": 30,
                    "instruction": "จับคู่องค์ประกอบของ MQTT กับบทบาท",
                    "explanation": "Publisher ส่งข้อความเข้า Topic ผ่าน Broker และ Subscriber รับข้อความจาก Topic ที่ติดตาม",
                    "pairs": [
                        {"left": "Sensor / ESP32", "right": "Publisher (ผู้ส่ง)"},
                        {"left": "Broker", "right": "ศูนย์กลางรับส่งข้อความ"},
                        {"left": "Dashboard", "right": "Subscriber (ผู้รับ)"},
                        {"left": "garden/zone1/moisture", "right": "Topic (ที่อยู่ของข้อความ)"},
                    ],
                },
                {
                    "type": "ordering", "title": "เส้นทางข้อมูล", "score": 20,
                    "instruction": "เรียงลำดับเส้นทางที่ข้อมูลเดินทางออกจากสวน",
                    "explanation": "ข้อมูลจาก Sensor ผ่าน ESP32 และ Network ก่อนถูกส่งด้วย MQTT",
                    "items": ["Sensor", "ESP32", "Connectivity", "MQTT"],
                },
                {
                    "type": "mission", "title": "ออกแบบ Topic ของสวน", "score": 15, "mission_type": "design",
                    "instruction": "ตั้งชื่อ Topic สำหรับข้อมูลอย่างน้อย 3 อย่างในสวน และเลือก Connectivity ของแต่ละจุดพร้อมเหตุผล",
                    "goal": "ออกแบบการสื่อสารของระบบได้ด้วยตัวเอง",
                    "requirements": ["ตั้งชื่อ Topic อย่างน้อย 3 Topic", "เลือก Connectivity ของแต่ละจุด", "ให้เหตุผลจาก Decision Factors"],
                },
            ],
        },
    },
]

CHAPTERS += [
    # =================================================================
    # CHAPTER 4
    # =================================================================
    {
        "seq": 4,
        "title": "Chapter 4: สร้างสมองส่วนกลางของเมือง",
        "description": "ข้อมูลจะไปอยู่ที่ไหน? เรียนรู้ IoT Platform, Database และ Dashboard",
        "skills": ["COLLECT", "VISUALIZE"],
        "state": "รับรู้ คิด สื่อสาร จดจำ มองเห็น แต่ยังต้องมีคนนั่งเฝ้า",
        "episodes": [
            ep(
                "EP.4.1", "บ้านของข้อมูล",
                previous="ข้อมูลที่ส่งผ่าน MQTT จาก Chapter 3",
                new_component="<b>IoT Platform</b>",
                capability="รับข้อมูล, เชื่อม Device, ตรวจสถานะ, จัดการ Device, ส่ง Command และเชื่อมบริการอื่น",
                architecture="Device\n  ↓\nMQTT\n  ↓\nIoT Platform",
            ),
            ep(
                "EP.4.2", "รู้จัก Device ของเรา",
                problem="อุปกรณ์เพิ่มขึ้นเรื่อย ๆ เช่น ESP32 01, ESP32 02, Sensor Zone A, Sensor Zone B จะรู้ได้อย่างไรว่าตัวไหนอยู่ที่ไหน",
                new_component="<b>Device Management</b>: Device ID, Status, Last Seen, Location",
                capability="รู้ว่าอุปกรณ์แต่ละตัวคือใคร อยู่ที่ไหน และยังออนไลน์อยู่หรือไม่",
            ),
            ep(
                "EP.4.3", "ข้อมูลไม่ได้มีแค่ \"ตอนนี้\"",
                story="ตอนแรก Moisture = 25% อีก 10 นาทีเป็น 30% อีก 20 นาทีเป็น 40%",
                new_component="<b>Historical Data</b>, <b>Timestamp</b>, <b>Database</b> และแนวคิด <b>Time-Series</b> (ไม่ลงลึก Database Engineering)",
                capability="เก็บข้อมูลพร้อมเวลา ทำให้ย้อนดูการเปลี่ยนแปลงได้",
            ),
            ep(
                "EP.4.4", "ข้อมูลจำนวนมากอ่านยาก",
                problem="ตัวเลขเรียงยาว 25, 27, 28, 31, 35, 41, 42... อ่านแล้วไม่เห็นภาพ",
                new_component="<b>Visualization</b>: เปลี่ยนตัวเลขเป็นภาพที่เข้าใจได้ทันที",
            ),
            ep(
                "EP.4.5", "Dashboard",
                new_component="<b>Dashboard</b>",
                capability="เปลี่ยน Data เป็น Number, Gauge, Chart, Status และ Indicator",
                activity="สร้าง Dashboard \"Garden Status\": Temperature, Moisture, Water Tank, Pump Status, Room Occupancy",
            ),
            ep(
                "EP.4.6", "Command Center",
                activity="รวมข้อมูลทุก Zone ไว้ที่เดียว และแยกให้เห็น Device Layer, Network Layer, Platform Layer, Application Layer",
                architecture=(
                    "Physical\n  ↓\nSensor\n  ↓\nESP32\n  ↓\nNetwork\n  ↓\nMQTT\n  ↓\nIoT Platform\n  ↓\nDatabase\n  ↓\nDashboard"
                ),
                unlock="ตอนนี้สวน <b>รับรู้ คิด สื่อสาร จดจำ มองเห็น</b> แต่ยังต้องมีคนนั่งเฝ้า → Chapter 5",
            ),
        ],
        "mission": {
            "title": "Mission Chapter 4: สร้าง Command Center",
            "description": "พาข้อมูลจากอุปกรณ์ไปเก็บและแสดงผลที่ศูนย์กลาง",
            "activities": [
                {
                    "type": "ordering", "title": "เส้นทางข้อมูลถึง Dashboard", "score": 35,
                    "instruction": "เรียงลำดับเส้นทางข้อมูลจากอุปกรณ์จนแสดงบน Dashboard",
                    "explanation": "Platform รับข้อมูลจาก MQTT แล้วเก็บลง Database ก่อนนำไปแสดงบน Dashboard",
                    "items": ["Device", "Network", "MQTT", "IoT Platform", "Database", "Dashboard"],
                },
                {
                    "type": "matching", "title": "ข้อมูลกับรูปแบบการแสดงผล", "score": 30,
                    "instruction": "เลือกรูปแบบแสดงผลที่เหมาะกับข้อมูลแต่ละอย่าง",
                    "explanation": "เลือกการแสดงผลตามลักษณะข้อมูล: สถานะใช้ Indicator ค่าที่มีช่วงใช้ Gauge แนวโน้มใช้ Chart",
                    "pairs": [
                        {"left": "Pump เปิดหรือปิด", "right": "Status Indicator"},
                        {"left": "ระดับน้ำในถังตอนนี้", "right": "Gauge"},
                        {"left": "ความชื้นในดินตลอดวัน", "right": "Chart"},
                        {"left": "อุณหภูมิล่าสุด", "right": "Number"},
                    ],
                },
                {
                    "type": "matching", "title": "Device Management", "score": 20,
                    "instruction": "จับคู่ข้อมูลอุปกรณ์กับความหมาย",
                    "explanation": "Device Management ช่วยให้รู้ว่าอุปกรณ์แต่ละตัวคือใคร อยู่ที่ไหน และยังทำงานอยู่หรือไม่",
                    "pairs": [
                        {"left": "Device ID", "right": "รหัสประจำอุปกรณ์"},
                        {"left": "Last Seen", "right": "เวลาที่ส่งข้อมูลครั้งล่าสุด"},
                        {"left": "Location", "right": "ตำแหน่งที่ติดตั้ง"},
                        {"left": "Status", "right": "ออนไลน์หรือออฟไลน์"},
                    ],
                },
                {
                    "type": "mission", "title": "ออกแบบ Dashboard Garden Status", "score": 15, "mission_type": "design",
                    "instruction": "ออกแบบ Dashboard ของสวน ระบุ Widget อย่างน้อย 4 ชิ้น ว่าแสดงข้อมูลอะไรด้วยรูปแบบใด",
                    "goal": "เปลี่ยนข้อมูลเป็นภาพที่ผู้ดูแลเข้าใจได้ทันที",
                    "requirements": ["มี Widget อย่างน้อย 4 ชิ้น", "ระบุข้อมูลและรูปแบบแสดงผลของแต่ละชิ้น", "มีอย่างน้อย 1 ชิ้นที่ใช้ข้อมูลย้อนหลัง"],
                },
            ],
        },
    },
    # =================================================================
    # CHAPTER 5
    # =================================================================
    {
        "seq": 5,
        "title": "Chapter 5: ทำให้ระบบดูแลตัวเอง",
        "description": "ต้องนั่งดู Dashboard ตลอดจริงหรือ? เรียนรู้ Automation, Rule และ Notification",
        "skills": ["AUTOMATE"],
        "state": "ดูแลตัวเองได้ในระดับหนึ่ง",
        "episodes": [
            ep(
                "EP.5.1", "ต้องนั่งดู Dashboard ตลอดจริงหรือ",
                previous="ข้อมูลบน Platform และ Dashboard จาก Chapter 4",
                new_component="<b>Automation</b>",
                architecture="Data\n  ↓\nCondition\n  ↓\nDecision\n  ↓\nAction",
            ),
            ep(
                "EP.5.2", "Rule Engine",
                new_component="<b>Threshold</b>, <b>Rule</b> และ <b>Action</b>",
                architecture="IF Moisture < 30%\nTHEN Pump ON",
            ),
            ep(
                "EP.5.3", "หลายเงื่อนไข",
                new_component="<b>AND</b> / <b>OR</b>: เงื่อนไขจริงในระบบมักมีมากกว่าหนึ่งตัว",
                architecture="IF Moisture < 30%\nAND Water Level > 20%\nTHEN Pump ON",
            ),
            ep(
                "EP.5.4", "ห้องไม่มีคนแต่ไฟยังเปิด",
                previous="Motion / Presence Sensor จาก Chapter 1",
                capability="Sensor เดิมนำมาแก้ปัญหาใหม่ได้เมื่อใช้ร่วมกับ Automation",
                architecture="IF No Presence\nAND Light = ON\nTHEN Light OFF",
            ),
            ep(
                "EP.5.5", "บางอย่างระบบไม่ควรทำเอง",
                problem="ถังน้ำเหลือ 5% ควรทำอะไร? เปิดปั๊ม? ปิดปั๊ม? หรือแจ้งเจ้าหน้าที่?",
                new_component="<b>Notification</b> และ <b>Human-in-the-Loop</b>",
                capability="บางเรื่องระบบควรตรวจพบแล้วแจ้งคนให้ตัดสินใจ",
                architecture="Detect\n  ↓\nNotify\n  ↓\nHuman Decision",
            ),
            ep(
                "EP.5.6", "Control จาก Platform",
                new_component=(
                    "<b>Edge Control</b> กับ <b>Cloud Control</b>: การตัดสินใจอยู่ได้หลายตำแหน่งใน Architecture "
                    "เช่น Pump Safety Logic ควรอยู่ที่ Local (ESP32) ส่วน Dashboard Schedule อาจอยู่บน Cloud"
                ),
                architecture=(
                    "Sensor\n  ↓\nController\n  ↓\nNetwork\n  ↓\nPlatform\n  ↓\nRule Engine\n  ↓\nCommand\n  ↓\n"
                    "Controller\n  ↓\nActuator\n(+ Alert → Human)"
                ),
                unlock="ตอนนี้สวน <b>\"ดูแลตัวเองได้ในระดับหนึ่ง\"</b> → Chapter 6",
            ),
        ],
        "mission": {
            "title": "Mission Chapter 5: สร้าง Smart Automation",
            "description": "ตั้งกฎอัตโนมัติ และแยกให้ออกว่าเรื่องไหนระบบทำเอง เรื่องไหนต้องแจ้งคน",
            "activities": [
                {
                    "type": "ordering", "title": "ขั้นตอนของ Automation", "score": 25,
                    "instruction": "เรียงลำดับขั้นตอนของ Automation",
                    "explanation": "ระบบนำข้อมูลมาตรวจเงื่อนไข ตัดสินใจ แล้วจึงสั่งการ",
                    "items": ["Data", "Condition", "Decision", "Action"],
                },
                {
                    "type": "matching", "title": "สถานการณ์กับการตอบสนอง", "score": 35,
                    "instruction": "จับคู่สถานการณ์กับสิ่งที่ระบบควรทำ",
                    "explanation": "เรื่องที่เสี่ยงหรือต้องใช้วิจารณญาณควรแจ้งคน (Human-in-the-Loop)",
                    "pairs": [
                        {"left": "ดินแห้ง และน้ำในถังพอ", "right": "เปิดปั๊มอัตโนมัติ"},
                        {"left": "ห้องไม่มีคน แต่ไฟเปิด", "right": "ปิดไฟอัตโนมัติ"},
                        {"left": "น้ำในถังเหลือ 5%", "right": "แจ้งเจ้าหน้าที่ให้ตัดสินใจ"},
                        {"left": "ปั๊มทำงานนานผิดปกติ", "right": "หยุดปั๊มทันทีที่อุปกรณ์ (Edge)"},
                    ],
                },
                {
                    "type": "matching", "title": "Edge หรือ Cloud", "score": 20,
                    "instruction": "เลือกว่า Logic แต่ละแบบควรอยู่ที่ไหน",
                    "explanation": "ความปลอดภัยของอุปกรณ์ต้องทำงานได้แม้ Network หลุด จึงควรอยู่ที่ Edge",
                    "pairs": [
                        {"left": "Pump Safety Logic", "right": "Edge (ESP32)"},
                        {"left": "ตารางรดน้ำจาก Dashboard", "right": "Cloud (Platform)"},
                    ],
                },
                {
                    "type": "mission", "title": "เขียนกฎอัตโนมัติของสวน", "score": 20, "mission_type": "design",
                    "instruction": "เขียน Rule อย่างน้อย 3 ข้อ (มี AND หรือ OR อย่างน้อย 1 ข้อ) และระบุ 1 เหตุการณ์ที่ต้องแจ้งคน",
                    "goal": "ทำให้ระบบดูแลตัวเองได้อย่างปลอดภัย",
                    "requirements": ["Rule อย่างน้อย 3 ข้อในรูป IF / THEN", "มี AND หรือ OR อย่างน้อย 1 ข้อ", "ระบุเหตุการณ์ที่ต้องแจ้งคน 1 เหตุการณ์"],
                },
            ],
        },
    },
    # =================================================================
    # CHAPTER 6
    # =================================================================
    {
        "seq": 6,
        "title": "Chapter 6: ความลับในข้อมูล",
        "description": "ค่าน้ำเพิ่มขึ้นผิดปกติเพราะอะไร? เรียนรู้ Timeline, Troubleshooting, Pattern และ AIoT",
        "skills": ["ANALYZE"],
        "state": "เรียนรู้จากอดีตและค้นหาความผิดปกติได้",
        "episodes": [
            ep(
                "EP.6.1", "ค่าน้ำเพิ่มขึ้นผิดปกติ",
                story="ผ่านไปหลายสัปดาห์ เจ้าหน้าที่พบค่าน้ำสูง แต่ Dashboard ปัจจุบันดูปกติ",
                problem="เราจะย้อนดูสิ่งที่เกิดขึ้นได้อย่างไร?",
                previous="Historical Data และ Timestamp จาก Chapter 4",
            ),
            ep(
                "EP.6.2", "Timeline",
                activity="เปิดกราฟย้อนหลัง แล้วใช้ Chart, Event Log, Pump State, Water Level และ Moisture ร่วมกัน",
                capability="พบว่า Pump เปิดในเวลาแปลก ๆ",
            ),
            ep(
                "EP.6.3", "หาปัญหาใน Architecture",
                activity=(
                    "ไล่ตรวจทีละ Layer: Sensor? → Controller? → Network? → Platform? → Automation? → Actuator? "
                    "<br>EP นี้นำ Architecture ทั้งหลักสูตรกลับมาใช้ในการ <b>Troubleshooting</b>"
                ),
                architecture="Sensor?\n  ↓\nController?\n  ↓\nNetwork?\n  ↓\nPlatform?\n  ↓\nAutomation?\n  ↓\nActuator?",
            ),
            ep(
                "EP.6.4", "Sensor ผิดหรือโลกจริงผิด",
                problem="ค่าความชื้นลดอย่างรวดเร็ว อาจเกิดจาก Sensor Fault หรือน้ำรั่วจริง",
                activity=(
                    "ใช้ข้อมูลหลายแหล่งประกอบกัน: Moisture ลด + Water Level ลด + Pump OFF "
                    "→ มีแนวโน้มว่าเกิด <b>Physical Problem</b> (น้ำรั่ว) ไม่ใช่ Sensor เสีย"
                ),
            ),
            ep(
                "EP.6.5", "Pattern",
                new_component="<b>Data Analytics</b>",
                capability="ระบบเรียนรู้รูปแบบ เช่น ปกติ Pump เปิดวันละ 4 ครั้ง แต่วันนี้เปิด 12 ครั้ง ระบบจึง Flag ได้",
            ),
            ep(
                "EP.6.6", "จาก IoT สู่ AIoT",
                new_component="<b>AI ใน IoT</b>: Pattern Recognition, Anomaly Detection, Prediction, Recommendation",
                capability="เช่น AI พบว่า \"การใช้น้ำวันนี้สูงกว่าค่าเฉลี่ย 42%\"",
                limitation="ยังไม่ให้ AI สั่งทุกอย่างเอง การใช้ AI ต้องมี Data, Context, Rule และ Human Oversight",
                architecture="IoT Data\n  ↓\nHistorical Data\n  ↓\nAnalytics / AI\n  ↓\nAnomaly\n  ↓\nAlert\n  ↓\nHuman / Automation",
                unlock="ตอนนี้สวน <b>\"เรียนรู้จากอดีตและค้นหาความผิดปกติได้\"</b> → ภารกิจสุดท้าย",
            ),
        ],
        "mission": {
            "title": "Mission Chapter 6: สร้างระบบ Anomaly Detection",
            "description": "ใช้ข้อมูลย้อนหลังหาสาเหตุความผิดปกติ และออกแบบการแจ้งเตือน",
            "activities": [
                {
                    "type": "ordering", "title": "ไล่หาปัญหาทีละ Layer", "score": 25,
                    "instruction": "เรียงลำดับ Layer ที่ต้องตรวจจากต้นทางข้อมูลถึงอุปกรณ์ที่สั่งงาน",
                    "explanation": "Troubleshooting ที่ดีไล่ตามเส้นทางข้อมูลทีละ Layer",
                    "items": ["Sensor", "Controller", "Network", "Platform", "Automation", "Actuator"],
                },
                {
                    "type": "matching", "title": "อาการกับสาเหตุที่น่าจะเป็น", "score": 30,
                    "instruction": "จับคู่อาการที่เห็นจากข้อมูลกับสาเหตุที่น่าจะเป็น",
                    "explanation": "ใช้ข้อมูลหลายแหล่งประกอบกันก่อนสรุปสาเหตุ",
                    "pairs": [
                        {"left": "Moisture ลด, Water Level ลด, Pump OFF", "right": "น้ำรั่ว (ปัญหาในโลกจริง)"},
                        {"left": "ค่าความชื้นกระโดด 0% ↔ 100% สลับกัน", "right": "Sensor เสีย"},
                        {"left": "ไม่มีข้อมูลเข้ามาทุก Sensor ในโซนเดียว", "right": "Network ของโซนนั้นหลุด"},
                        {"left": "Pump เปิดวันละ 12 ครั้ง (ปกติ 4)", "right": "Rule หรือ Automation ผิดปกติ"},
                    ],
                },
                {
                    "type": "ordering", "title": "เส้นทาง Anomaly Detection", "score": 20,
                    "instruction": "เรียงลำดับตั้งแต่ข้อมูลจนถึงการแจ้งเตือน",
                    "explanation": "AI ใช้ข้อมูลย้อนหลังหาความผิดปกติ แล้วแจ้งคนหรือ Automation",
                    "items": ["IoT Data", "Historical Data", "Analytics / AI", "Anomaly", "Alert", "Human / Automation"],
                },
                {
                    "type": "mission", "title": "รายงานความผิดปกติ", "score": 25, "mission_type": "analysis",
                    "instruction": "สมมติว่า Pump เปิดตอนตี 2 ทุกคืน เขียนขั้นตอนตรวจหาสาเหตุ และออกแบบการแจ้งเตือนที่มีคนร่วมตัดสินใจ",
                    "goal": "ใช้ข้อมูลและ Architecture หาสาเหตุความผิดปกติได้",
                    "requirements": ["ระบุข้อมูลที่ต้องดูอย่างน้อย 3 อย่าง", "ไล่ตรวจตาม Layer", "ออกแบบ Alert ที่ให้คนตัดสินใจ"],
                },
            ],
        },
    },
    # =================================================================
    # CHAPTER 7
    # =================================================================
    {
        "seq": 7,
        "title": "Chapter 7: ภารกิจสุดท้าย",
        "description": "สร้างระบบใหม่ด้วยตัวเอง ตั้งแต่ Requirement จนถึง Final Simulation 24 ชั่วโมง",
        "skills": ["CREATE"],
        "state": "ผู้เรียนออกแบบระบบ IoT จากปัญหาได้ด้วยตัวเอง",
        "episodes": [
            ep(
                "EP.7.1", "คืนก่อนเปิดสวน",
                story=(
                    "คืนก่อนเปิดสวน Configuration บางส่วนหาย Device บางตัว Offline และ Automation บาง Rule ถูก Reset "
                    "ไอโอบอกว่า \"ครั้งนี้ฉันจะไม่บอกว่าต้องใช้อะไร\""
                ),
            ),
            ep(
                "EP.7.2", "วิเคราะห์ Requirement",
                problem=(
                    "สวนต้อง: 1) ตรวจความชื้น 2) รดน้ำอัตโนมัติ 3) ตรวจระดับน้ำ 4) แจ้งเตือนเมื่อน้ำต่ำ "
                    "5) ตรวจการใช้พื้นที่ 6) ปิดไฟเมื่อไม่มีคน 7) ดูข้อมูลย้อนหลัง 8) ตรวจความผิดปกติ"
                ),
                activity="แปลง <b>Requirement → System Function</b> ทีละข้อ",
            ),
            ep(
                "EP.7.3", "เลือก Component",
                activity=(
                    "Toolbox มีทั้งของที่จำเป็นและไม่จำเป็น: Sensors, Controller, Relay, Gateway, Wi-Fi, Bluetooth, LoRa, "
                    "MQTT, Platform, Database, Dashboard, Automation, AI ผู้เรียนต้องเลือกเอง"
                ),
            ),
            ep(
                "EP.7.4", "ประกอบ Architecture",
                activity="ต่อ Architecture บน Canvas ว่างด้วยตัวเอง",
                architecture=(
                    "Physical Layer\n  ↓\nSensor Layer\n  ↓\nEdge Layer\n  ↓\nConnectivity Layer\n  ↓\nMessaging Layer\n  ↓\n"
                    "Platform Layer\n  ↓\nData Layer\n  ↓\nApplication Layer\n  ↓\nAutomation / Intelligence Layer"
                ),
            ),
            ep(
                "EP.7.5", "Data Flow Test",
                simulation="ระบบยิง Event: Moisture = 18% ผู้เรียนตรวจว่าข้อมูลเดินทางครบหรือไม่",
                architecture="Sensor → ESP32 → MQTT → Platform → Database → Dashboard",
            ),
            ep(
                "EP.7.6", "Control Flow Test",
                simulation="Event: Moisture < 30% ต้องเกิด Rule → Command → ESP32 → Relay → Pump ON",
                architecture="Rule\n  ↓\nCommand\n  ↓\nESP32\n  ↓\nRelay\n  ↓\nPump ON",
            ),
            ep(
                "EP.7.7", "Failure Test",
                simulation="จำลอง Failure: Wi-Fi หลุด, Sensor เสีย, Platform Offline, Water Tank Empty",
                activity=(
                    "ตอบว่าระบบส่วนไหนยังควรทำงานได้ "
                    "<br><b>ระบบ IoT ที่ดีไม่ได้ออกแบบเฉพาะตอนทุกอย่างทำงานปกติ</b>"
                ),
            ),
            ep(
                "EP.7.8", "Final Simulation",
                simulation=(
                    "จำลอง 24 ชั่วโมง: 06:00 ดินเริ่มแห้ง / 08:00 คนเข้าพื้นที่ / 12:00 อุณหภูมิสูง / "
                    "15:00 ระดับน้ำต่ำ / 18:00 ไม่มีคนในอาคาร / 22:00 การใช้น้ำผิดปกติ"
                ),
                activity="ตรวจว่าระบบที่ตัวเองสร้างจัดการแต่ละเหตุการณ์ได้หรือไม่",
            ),
            ep(
                "EP.7.9", "เปิดสวนอัจฉริยะ",
                story="กลับมาที่ฉากเดียวกับ Chapter 0 แต่ทุกอย่างต่างไปจากเดิม จาก \"ไม่มีใครรู้ว่าเกิดอะไรขึ้น\" กลายเป็น",
                architecture=(
                    "Sensor (รู้)\n  ↓\nController (คิด)\n  ↓\nNetwork (สื่อสาร)\n  ↓\nPlatform (รวบรวม)\n  ↓\n"
                    "Database (จดจำ)\n  ↓\nDashboard (แสดงผล)\n  ↓\nAutomation (ตัดสินใจ)\n  ↓\nActuator (ลงมือทำ)\n  ↓\n"
                    "AI (ช่วยค้นหาสิ่งผิดปกติ)"
                ),
                unlock=(
                    "ผลลัพธ์ของหลักสูตร: <b>\"ผู้เรียนสามารถมองปัญหา แล้วคิดเป็นโครงสร้างระบบ IoT ได้\"</b> "
                    "ไม่ใช่เพียงรู้จักชื่ออุปกรณ์ IoT"
                ),
            ),
        ],
        "mission": {
            "title": "Final Mission: เปิดสวนอัจฉริยะ",
            "description": "ภารกิจ IoT สุดท้าย: ออกแบบระบบ Smart Garden ครบทุก Layer จาก Requirement ด้วยตัวเอง",
            "activities": [
                {
                    "type": "matching", "title": "Requirement → System Function", "score": 20,
                    "instruction": "จับคู่ Requirement ของสวนกับองค์ประกอบของระบบที่ใช้ทำ",
                    "explanation": "แต่ละ Requirement แปลงเป็นหน้าที่ของระบบในแต่ละ Layer",
                    "pairs": [
                        {"left": "ตรวจความชื้นในดิน", "right": "Soil Moisture Sensor"},
                        {"left": "รดน้ำอัตโนมัติ", "right": "Rule + Relay + Pump"},
                        {"left": "แจ้งเตือนเมื่อน้ำต่ำ", "right": "Water Level Sensor + Notification"},
                        {"left": "ปิดไฟเมื่อไม่มีคน", "right": "Presence Sensor + Automation"},
                        {"left": "ดูข้อมูลย้อนหลัง", "right": "Database + Dashboard"},
                        {"left": "ตรวจความผิดปกติ", "right": "Analytics / AI"},
                    ],
                },
                {
                    "type": "ordering", "title": "ประกอบ Architecture", "score": 25,
                    "instruction": "เรียง Layer ของระบบจากโลกจริงจนถึง Automation / Intelligence",
                    "explanation": "Architecture ที่สะสมมาตลอดหลักสูตรครบ 9 Layer",
                    "items": [
                        "Physical Layer", "Sensor Layer", "Edge Layer", "Connectivity Layer", "Messaging Layer",
                        "Platform Layer", "Data Layer", "Application Layer", "Automation / Intelligence Layer",
                    ],
                },
                {
                    "type": "ordering", "title": "Control Flow Test", "score": 15,
                    "instruction": "เมื่อ Moisture < 30% เรียงลำดับการทำงานจนปั๊มเปิด",
                    "explanation": "คำสั่งเดินทางย้อนกลับจาก Platform ลงไปถึงอุปกรณ์",
                    "items": ["Rule", "Command", "ESP32", "Relay", "Pump ON"],
                },
                {
                    "type": "matching", "title": "Failure Test", "score": 15,
                    "instruction": "เมื่อเกิดความล้มเหลวแต่ละแบบ ส่วนไหนของระบบยังควรทำงานได้",
                    "explanation": "ระบบที่ดีต้องออกแบบเผื่อตอนมีส่วนใดส่วนหนึ่งล้มเหลว",
                    "pairs": [
                        {"left": "Wi-Fi หลุด", "right": "ESP32 ยังรดน้ำตาม Logic ในเครื่อง"},
                        {"left": "Platform Offline", "right": "Safety Logic ที่ Edge ยังป้องกันปั๊ม"},
                        {"left": "Water Tank Empty", "right": "หยุดปั๊มและแจ้งเจ้าหน้าที่"},
                        {"left": "Sensor เสีย", "right": "ตรวจพบค่าผิดปกติและแจ้งซ่อม"},
                    ],
                },
                {
                    "type": "mission", "title": "ออกแบบระบบ Smart Garden ของฉัน", "score": 25, "mission_type": "project",
                    "instruction": (
                        "เลือกโจทย์ 1 ข้อ เช่น \"ระบบตรวจห้องเรียนและลดการใช้พลังงานเมื่อไม่มีคน\" "
                        "แล้วตอบทีละขั้น: ต้องรู้อะไร → วัดด้วยอะไร → ใครประมวลผล → ส่งข้อมูลอย่างไร → ไปที่ไหน → "
                        "ดูอย่างไร → ระบบควรทำอะไร → สั่งอะไร"
                    ),
                    "goal": "มองปัญหาแล้วคิดเป็นโครงสร้างระบบ IoT ได้ด้วยตัวเอง",
                    "requirements": [
                        "ระบุข้อมูลที่ต้องรู้และ Sensor ที่ใช้",
                        "ระบุ Controller และ Connectivity พร้อมเหตุผล",
                        "ระบุ Platform, Database และ Dashboard",
                        "เขียน Automation Rule อย่างน้อย 2 ข้อ",
                        "อธิบายว่าระบบรับมือ Failure อย่างน้อย 1 แบบอย่างไร",
                    ],
                },
            ],
        },
    },
]

# ลำดับส่วนเนื้อหาของแต่ละ EP (ตามแบบมาตรฐาน 10 ส่วนของเอกสาร)
SECTION_ORDER = [
    ("story", "เรื่องราว", "text"),
    ("problem", "ปัญหา", "text"),
    ("previous", "ความรู้จาก EP ก่อนหน้า", "text"),
    ("new_component", "อุปกรณ์ / แนวคิดใหม่", "text"),
    ("capability", "ความสามารถ", "text"),
    ("limitation", "ข้อจำกัด", "text"),
    ("architecture", "Architecture", "code"),
    ("activity", "กิจกรรม", "text"),
    ("simulation", "Simulation", "text"),
    ("unlock", "ปลดล็อก / ปัญหาถัดไป", "text"),
]
