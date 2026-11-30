import { useCallback, useEffect, useState } from "react";
import { LuFileUp, LuSearch, LuUserPlus, LuPlus, LuPencil, LuTrash2, LuUsers, LuGraduationCap } from "react-icons/lu";
import adminService from "../../../../services/adminService";
import { notify } from "../../../../store/useToastStore";
import AddMemberModal from "../../Schools/components/AddMemberModal";
import EditMemberRoleModal from "../../Schools/components/EditMemberRoleModal";
import RemoveMemberModal from "../../Schools/components/RemoveMemberModal";
import CreateClassroomModal from "../../Schools/components/CreateClassroomModal";
import EditClassroomModal from "../../Schools/components/EditClassroomModal";
import DeleteClassroomConfirmModal from "../../Schools/components/DeleteClassroomConfirmModal";
import ImportMembersModal from "./ImportMembersModal";

// ======================================================
// SchoolPeopleSection — สมาชิกและห้องเรียนของโรงเรียน (อยู่ใต้ฟอร์มในหน้าแก้ไขโรงเรียน)
// สิทธิ์เข้าคอร์สตามโรงเรียน/ชั้นปีอ่านจากข้อมูลนี้:
//   สมาชิก (school_users) = นักเรียนอยู่โรงเรียนไหน, ห้องเรียน (grade_level) = อยู่ชั้นไหน
// ใช้ Modal เพิ่ม/แก้/ลบ ชุดเดิมของ SchoolDetailModal และ API เดิมทั้งหมด
// ======================================================

export const SCHOOL_ROLE_LABELS = {
  admin: "ผู้ดูแลโรงเรียน",
  teacher: "ครู",
  student: "นักเรียน",
  member: "สมาชิก",
};

const ROLE_STYLE = {
  admin: "bg-violet-50 text-violet-800",
  teacher: "bg-sky-50 text-sky-900",
  student: "bg-emerald-50 text-[#004643]",
  member: "bg-gray-100 text-[#4B5563]",
};

const memberName = (m) =>
  m.display_name || [m.first_name, m.last_name].filter(Boolean).join(" ") || m.email || "ผู้ใช้";

function SchoolPeopleSection({ school, canEdit }) {
  const [tab, setTab] = useState("members");
  const [members, setMembers] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [memberModal, setMemberModal] = useState({ mode: null, member: null });
  const [classModal, setClassModal] = useState({ mode: null, classroom: null });
  // แถวสมาชิกที่กำลังเลือกห้องเรียน: { id: school_user_id, picked: Set(classroom_id) }
  const [roomEdit, setRoomEdit] = useState(null);
  const [roomSaving, setRoomSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const schoolId = school.school_id;

  const fetchMembers = useCallback(async () => {
    const res = await adminService.getSchoolMembers(schoolId, {
      search: search.trim() || undefined,
      role: roleFilter || undefined,
    });
    setMembers(res.members || []);
  }, [schoolId, search, roleFilter]);

  const fetchClassrooms = useCallback(async () => {
    const res = await adminService.getSchoolClassrooms(schoolId);
    setClassrooms(res.classrooms || []);
  }, [schoolId]);

  // โหลดห้องเรียนครั้งเดียว (ใช้นับจำนวนบนแท็บด้วย)
  useEffect(() => {
    fetchClassrooms().catch(() => notify.error("โหลดห้องเรียนไม่สำเร็จ"));
  }, [fetchClassrooms]);

  // รายชื่อสมาชิก: โหลดใหม่เมื่อเปลี่ยนคำค้น (หน่วง 300ms) หรือบทบาท
  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      fetchMembers()
        .catch(() => notify.error("โหลดรายชื่อสมาชิกไม่สำเร็จ"))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [fetchMembers]);

  // Modal เดิมจะแสดง error เองถ้า throw จึงส่งต่อ error ออกไป
  const run = async (fn, message, reload) => {
    await fn();
    notify.success(message);
    await reload();
  };

  const openRooms = (m) =>
    setRoomEdit(
      roomEdit?.id === m.school_user_id
        ? null
        : { id: m.school_user_id, picked: new Set((m.classrooms || []).map((c) => c.classroom_id)) }
    );

  const toggleRoom = (id) =>
    setRoomEdit((cur) => {
      const picked = new Set(cur.picked);
      if (picked.has(id)) picked.delete(id);
      else picked.add(id);
      return { ...cur, picked };
    });

  const saveRooms = async () => {
    setRoomSaving(true);
    try {
      await adminService.setSchoolMemberClassrooms(schoolId, roomEdit.id, { classroom_ids: [...roomEdit.picked] });
      notify.success("บันทึกห้องเรียนของสมาชิกแล้ว");
      setRoomEdit(null);
      await reloadAll();
    } catch (err) {
      notify.error(err.response?.data?.message || "บันทึกห้องเรียนไม่สำเร็จ");
    } finally {
      setRoomSaving(false);
    }
  };

  const reloadAll = () => Promise.all([fetchMembers(), fetchClassrooms()]);

  const tabs = [
    { key: "members", label: "สมาชิก", icon: LuUsers },
    { key: "classrooms", label: "ห้องเรียน", icon: LuGraduationCap, count: classrooms.length },
  ];

  return (
    <section className="space-y-4 rounded-[16px] border border-[#E5E9E7] bg-white p-6 shadow-2xs sm:p-8">
      <div className="space-y-1">
        <h2 className="text-lg font-black text-[#26332F]">สมาชิกและห้องเรียน</h2>
        <p className="text-xs text-[#6B7773]">
          ระบบใช้ข้อมูลนี้ตรวจสิทธิ์เข้าคอร์ส: นักเรียนต้องเป็นสมาชิกของโรงเรียน และอยู่ในห้องเรียนที่ระบุระดับชั้น
          (เช่น ม.4) จึงจะเข้าคอร์สที่จำกัดตามโรงเรียน/ชั้นปีได้
        </p>
      </div>

      <div role="tablist" className="flex gap-1 border-b border-[#E5E9E7]">
        {tabs.map((t) => {
          const Icon = t.icon;
          const on = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm transition cursor-pointer ${
                on ? "border-[#004643] font-bold text-[#004643]" : "border-transparent text-[#6B7773] hover:text-[#26332F]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
              {t.count !== undefined && <span className="text-xs font-normal">({t.count})</span>}
            </button>
          );
        })}
      </div>

      {tab === "members" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <label className="relative min-w-[200px] flex-1">
              <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7773]" aria-hidden="true" />
              <input
                type="search"
                aria-label="ค้นหาสมาชิก"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อหรืออีเมล"
                className="w-full rounded-xl border border-[#E5E9E7] bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#ABD1C6] focus:outline-none"
              />
            </label>
            <select
              aria-label="กรองตามบทบาท"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-[#E5E9E7] bg-white px-3 text-sm cursor-pointer"
            >
              <option value="">ทุกบทบาท</option>
              {Object.entries(SCHOOL_ROLE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            {canEdit && (
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#004643] bg-white px-4 py-2.5 text-sm font-bold text-[#004643] hover:bg-[#ABD1C6]/20 cursor-pointer"
              >
                <LuFileUp className="h-4 w-4" aria-hidden="true" />
                นำเข้า CSV
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setMemberModal({ mode: "add", member: null })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#00332f] cursor-pointer"
              >
                <LuUserPlus className="h-4 w-4" aria-hidden="true" />
                เพิ่มสมาชิก
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5E9E7]">
            {loading && !members.length ? (
              <p className="p-6 text-center text-sm text-[#6B7773]">กำลังโหลดรายชื่อสมาชิก...</p>
            ) : !members.length ? (
              <p className="p-6 text-center text-sm text-[#6B7773]">
                {search || roleFilter ? "ไม่พบสมาชิกตามเงื่อนไข" : "ยังไม่มีสมาชิกในโรงเรียนนี้"}
              </p>
            ) : (
              members.map((m) => {
                const editingRooms = roomEdit?.id === m.school_user_id;
                const rooms = m.classrooms || [];
                return (
                  <div key={m.school_user_id} className="border-b border-[#E5E9E7] last:border-b-0">
                    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ABD1C6]/30 text-sm font-black text-[#004643]">
                        {memberName(m).trim()[0]?.toUpperCase() || "?"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#26332F]">{memberName(m)}</p>
                        <p className="truncate text-xs text-[#6B7773]">
                          {m.email}
                          {rooms.length > 0 && (
                            <span className="text-sky-900"> · {rooms.map((c) => c.classroom_name).join(", ")}</span>
                          )}
                          {m.school_role === "student" && rooms.length === 0 && (
                            <span className="text-amber-700"> · ยังไม่อยู่ห้องเรียน</span>
                          )}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${ROLE_STYLE[m.school_role] || ROLE_STYLE.member}`}>
                        {SCHOOL_ROLE_LABELS[m.school_role] || m.school_role}
                      </span>
                      {canEdit && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openRooms(m)}
                            aria-expanded={editingRooms}
                            disabled={!classrooms.length}
                            title={classrooms.length ? "เลือกห้องเรียนของสมาชิก" : "เพิ่มห้องเรียนในแท็บห้องเรียนก่อน"}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                              editingRooms
                                ? "border-[#004643] bg-[#ABD1C6]/20 text-[#004643]"
                                : "border-[#E5E9E7] bg-white text-[#26332F] hover:bg-gray-50"
                            }`}
                          >
                            ห้องเรียน
                          </button>
                          <button
                            type="button"
                            onClick={() => setMemberModal({ mode: "role", member: m })}
                            className="rounded-xl border border-[#E5E9E7] bg-white px-3 py-1.5 text-xs font-bold text-[#26332F] hover:bg-gray-50 cursor-pointer"
                          >
                            เปลี่ยนบทบาท
                          </button>
                          <button
                            type="button"
                            onClick={() => setMemberModal({ mode: "remove", member: m })}
                            className="rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            นำออก
                          </button>
                        </div>
                      )}
                    </div>

                    {editingRooms && (
                      <div className="space-y-3 bg-[#FAFAFA] px-4 py-3 sm:pl-16">
                        <p className="text-xs text-[#6B7773]">เลือกได้หลายห้อง ระดับชั้นของห้องใช้ตรวจสิทธิ์คอร์สที่จำกัดชั้นปี</p>
                        <div className="flex flex-wrap gap-1.5">
                          {classrooms.map((cr) => {
                            const on = roomEdit.picked.has(cr.classroom_id);
                            return (
                              <button
                                key={cr.classroom_id}
                                type="button"
                                aria-pressed={on}
                                onClick={() => toggleRoom(cr.classroom_id)}
                                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                  on ? "border-[#004643] bg-[#004643] text-white" : "border-[#E5E9E7] bg-white text-[#26332F] hover:border-[#ABD1C6]"
                                }`}
                              >
                                {cr.classroom_name}
                                {cr.grade_level && cr.grade_level !== cr.classroom_name ? ` · ${cr.grade_level}` : ""}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={saveRooms}
                            disabled={roomSaving}
                            className="rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white hover:bg-[#00332f] disabled:opacity-50 cursor-pointer"
                          >
                            {roomSaving ? "กำลังบันทึก..." : "บันทึกห้องเรียน"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoomEdit(null)}
                            className="rounded-xl border border-[#E5E9E7] bg-white px-4 py-2 text-xs font-bold text-[#26332F] hover:bg-gray-50 cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <p className="text-xs text-[#6B7773]">แสดง {members.length} คน</p>
        </div>
      )}

      {tab === "classrooms" && (
        <div className="space-y-3">
          {canEdit && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setClassModal({ mode: "create", classroom: null })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004643] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#00332f] cursor-pointer"
              >
                <LuPlus className="h-4 w-4" aria-hidden="true" />
                เพิ่มห้องเรียน
              </button>
            </div>
          )}
          <div className="overflow-hidden rounded-2xl border border-[#E5E9E7]">
            {!classrooms.length ? (
              <p className="p-6 text-center text-sm text-[#6B7773]">ยังไม่มีห้องเรียน เพิ่มห้องเรียนพร้อมระดับชั้น เช่น ม.4/1</p>
            ) : (
              classrooms.map((cr) => (
                <div key={cr.classroom_id} className="flex flex-wrap items-center gap-3 border-b border-[#E5E9E7] px-4 py-3 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#26332F]">{cr.classroom_name}</p>
                    <p className="text-xs text-[#6B7773]">
                      ระดับชั้น {cr.grade_level || "—"} · ปีการศึกษา {cr.academic_year || "—"} · {cr.student_count ?? 0} คน
                    </p>
                  </div>
                  {(cr.status || "active") !== "active" && (
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-bold text-[#4B5563]">ปิดใช้งาน</span>
                  )}
                  {canEdit && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setClassModal({ mode: "edit", classroom: cr })}
                        aria-label={`แก้ไข ${cr.classroom_name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B7773] hover:bg-gray-100 hover:text-[#004643] cursor-pointer"
                      >
                        <LuPencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setClassModal({ mode: "delete", classroom: cr })}
                        aria-label={`ลบ ${cr.classroom_name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B7773] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <LuTrash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <ImportMembersModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        school={school}
        onImported={() => reloadAll()}
      />
      <AddMemberModal
        isOpen={memberModal.mode === "add"}
        onClose={() => setMemberModal({ mode: null, member: null })}
        schoolId={schoolId}
        schoolName={school.name}
        onSubmit={(payload) =>
          run(() => adminService.addSchoolMember(schoolId, payload), "เพิ่มสมาชิกเข้าโรงเรียนแล้ว", fetchMembers)
        }
      />
      <EditMemberRoleModal
        isOpen={memberModal.mode === "role"}
        onClose={() => setMemberModal({ mode: null, member: null })}
        member={memberModal.member}
        schoolName={school.name}
        onSubmit={(mem, role) =>
          run(
            () => adminService.updateSchoolMemberRole(schoolId, mem.school_user_id, { role }),
            "เปลี่ยนบทบาทสมาชิกแล้ว",
            fetchMembers
          )
        }
      />
      <RemoveMemberModal
        isOpen={memberModal.mode === "remove"}
        onClose={() => setMemberModal({ mode: null, member: null })}
        member={memberModal.member}
        schoolName={school.name}
        onConfirm={(mem) =>
          run(() => adminService.removeSchoolMember(schoolId, mem.school_user_id), "นำสมาชิกออกจากโรงเรียนแล้ว", fetchMembers)
        }
      />
      <CreateClassroomModal
        isOpen={classModal.mode === "create"}
        onClose={() => setClassModal({ mode: null, classroom: null })}
        schoolId={schoolId}
        schoolName={school.name}
        onSubmit={(payload) =>
          run(() => adminService.createSchoolClassroom(schoolId, payload), "เพิ่มห้องเรียนแล้ว", fetchClassrooms)
        }
      />
      <EditClassroomModal
        isOpen={classModal.mode === "edit"}
        onClose={() => setClassModal({ mode: null, classroom: null })}
        classroom={classModal.classroom}
        schoolName={school.name}
        onSubmit={(payload) =>
          run(
            () => adminService.updateSchoolClassroom(schoolId, classModal.classroom.classroom_id, payload),
            "บันทึกห้องเรียนแล้ว",
            reloadAll
          )
        }
      />
      <DeleteClassroomConfirmModal
        isOpen={classModal.mode === "delete"}
        onClose={() => setClassModal({ mode: null, classroom: null })}
        classroom={classModal.classroom}
        onConfirm={(cr) =>
          run(() => adminService.deleteSchoolClassroom(schoolId, cr.classroom_id), "ลบห้องเรียนแล้ว", reloadAll)
        }
      />
    </section>
  );
}

export default SchoolPeopleSection;
