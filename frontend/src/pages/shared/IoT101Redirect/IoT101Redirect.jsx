import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import classroomService from "../../../services/classroomService";
import Loading from "../../../components/common/Loading";

// ======================================================
// IoT101Redirect (Phase 2 ข้อ 5)
// URL เดิม /classrooms/iot-101 (และ /classrooms/iot-101/lessons/...) เคยเป็นหน้า Mock Data
// ตอนนี้ IoT 101 เป็นคอร์สจริงในระบบ หน้านี้หาคอร์สจริงแล้วพาไปที่ /classrooms/<id>
// ถ้ายังไม่ได้ติดตั้งคอร์ส (ยังไม่รัน flask seed-iot101) จะแจ้งให้ทราบ
// ======================================================
export const isIoT101Course = (course) => /IoT 101/i.test(course?.title || "");

function IoT101Redirect() {
  const navigate = useNavigate();
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let alive = true;
    classroomService
      .getClassrooms()
      .then((data) => {
        if (!alive) return;
        const course = (data.classrooms || []).find(isIoT101Course);
        if (course) navigate(`/classrooms/${course.classroom_id}`, { replace: true });
        else setNotFound(true);
      })
      .catch(() => alive && setNotFound(true));
    return () => {
      alive = false;
    };
  }, [navigate]);

  if (!notFound) {
    return (
      <div className="py-24 flex justify-center">
        <Loading text="กำลังเปิดคอร์ส IoT 101..." />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-lg py-20 text-center space-y-3">
      <h1 className="text-xl font-black text-[#26332F]">ยังไม่พบคอร์ส IoT 101</h1>
      <p className="text-sm text-[#6B7773]">
        คอร์สอาจยังไม่ได้ติดตั้งในระบบ หรือยังไม่เปิดให้เข้าถึง ผู้ดูแลระบบติดตั้งได้ด้วยคำสั่ง{" "}
        <code className="rounded bg-[#FAFAFA] px-1.5 py-0.5 text-xs">flask seed-iot101</code>
      </p>
      <Link to="/classrooms" className="inline-block text-sm font-bold text-[#004643] underline">
        ไปหน้ารายการคอร์ส
      </Link>
    </div>
  );
}

export default IoT101Redirect;
