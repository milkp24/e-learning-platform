import { useState, useEffect, useRef } from "react";
import useAuthStore from "../../../store/useAuthStore";
import ProfileHeader from "./components/ProfileHeader";
import ProfileStatusAlert from "./components/ProfileStatusAlert";
import AccountDetailsSection from "./components/AccountDetailsSection";
import EditProfileSection from "./components/EditProfileSection";
import ChangePasswordSection from "./components/ChangePasswordSection";
import { notify } from "../../../store/useToastStore";

/**
 * Profile Page Component (หน้าโปรไฟล์ผู้ใช้งาน)
 * Decomposed into Modular Sections:
 * 1. ProfileHeader
 * 2. ProfileStatusAlert
 * 3. AccountDetailsSection (Read-only)
 * 4. EditProfileSection (Form: display_name, profile_image)
 * 5. ChangePasswordSection (Form: current_password, new_password, confirm_password)
 */
function Profile() {
  const { user, updateProfile, fetchCurrentUser, isLoading } = useAuthStore();

  const [displayName, setDisplayName] = useState("");
  const [profileImage, setProfileImage] = useState("");
  // UAT-024: ข้อมูลจากการลงทะเบียนที่ผู้ใช้แก้ไขเองได้ (ยกเว้นอีเมลเข้าสู่ระบบและบทบาท)
  const [regInfo, setRegInfo] = useState({
    title: "",
    first_name: "",
    last_name: "",
    occupation: "",
    institution_name: "",
    institution_email: "",
  });
  const loadedUserIdRef = useRef(null);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });

  // ดึงข้อมูลล่าสุดจาก API ทุกครั้งที่เข้าหน้านี้
  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  // โหลดข้อมูลเดิมมาใส่ในช่อง input ครั้งเดียวต่อผู้ใช้
  // (ไม่เขียนทับทุกครั้งที่ user ถูกดึงใหม่ เช่น ตอนสลับหน้าต่าง ไม่งั้นค่าที่กำลังพิมพ์จะเด้งกลับ)
  const fillFormFromUser = (u) => {
    const p = u?.profile || {};
    setDisplayName(p.display_name || u?.display_name || "");
    setProfileImage(p.profile_image || "");
    setRegInfo({
      title: p.title || "",
      first_name: p.first_name || "",
      last_name: p.last_name || "",
      occupation: p.occupation || "",
      institution_name: p.institution_name || "",
      institution_email: p.institution_email || "",
    });
  };

  useEffect(() => {
    if (user?.profile && loadedUserIdRef.current !== user.user_id) {
      loadedUserIdRef.current = user.user_id;
      fillFormFromUser(user);
    }
  }, [user]);

  const handleRegInfoChange = (field, value) => {
    setRegInfo((prev) => ({ ...prev, [field]: value }));
  };

  // จัดการการส่งฟอร์มแก้ไขโปรไฟล์
  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage({ type: "", text: "" });

    const cleanName = displayName.trim();
    if (!cleanName) {
      setStatusMessage({ type: "error", text: "กรุณาระบุชื่อแสดงผล" });
      return;
    }
    if (cleanName.length < 2) {
      setStatusMessage({ type: "error", text: "ชื่อแสดงผลต้องมีความยาวอย่างน้อย 2 ตัวอักษร" });
      return;
    }
    if (cleanName.length > 100) {
      setStatusMessage({ type: "error", text: "ชื่อแสดงผลต้องมีความยาวไม่เกิน 100 ตัวอักษร" });
      return;
    }

    const trimmed = Object.fromEntries(
      Object.entries(regInfo).map(([k, v]) => [k, (v || "").trim()])
    );
    if (!trimmed.title || !trimmed.first_name || !trimmed.last_name || !trimmed.occupation) {
      setStatusMessage({ type: "error", text: "กรุณากรอกคำนำหน้า ชื่อจริง นามสกุล และอาชีพให้ครบ" });
      return;
    }
    if (
      ["นักเรียน", "นักศึกษา", "อาจารย์"].includes(trimmed.occupation) &&
      (!trimmed.institution_name || !trimmed.institution_email)
    ) {
      setStatusMessage({ type: "error", text: "กรุณากรอกชื่อสถาบันและอีเมลสถาบัน" });
      return;
    }

    // ส่งข้อมูลไปอัปเดตที่ Backend
    const result = await updateProfile({
      display_name: displayName.trim(),
      profile_image: profileImage.trim() || null,
      ...trimmed,
    });

    if (result.success) {
      notify.success("อัปเดตข้อมูลโปรไฟล์เรียบร้อยแล้ว");
      const fresh = useAuthStore.getState().user;
      if (fresh) fillFormFromUser(fresh); // แสดงค่าที่บันทึกจริงจากระบบ
    } else {
      setStatusMessage({ type: "error", text: result.error });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* 1. Profile Header */}
      <ProfileHeader />

      {/* 2. Status Alert */}
      <ProfileStatusAlert statusMessage={statusMessage} />

      {/* 3. Account Details (Read-only) */}
      <AccountDetailsSection user={user} displayName={displayName} />

      {/* 4. Edit Profile Section */}
      <EditProfileSection
        user={user}
        displayName={displayName}
        onDisplayNameChange={setDisplayName}
        profileImage={profileImage}
        onProfileImageChange={setProfileImage}
        regInfo={regInfo}
        onRegInfoChange={handleRegInfoChange}
        onSubmit={handleSubmit}
        isLoading={isLoading}
      />

      {/* 5. Change Password Section (แยกการทำงานชัดเจน: แก้ไขข้อมูลส่วนตัว ≠ เปลี่ยนรหัสผ่าน) */}
      <ChangePasswordSection />
    </div>
  );
}

export default Profile;
