import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import adminService from "../../../services/adminService";
import useAuthStore from "../../../store/useAuthStore";
import useUrlParam from "../../../hooks/useUrlParam";
import SchoolStatCards from "./components/SchoolStatCards";
import SchoolFilters from "./components/SchoolFilters";
import SchoolTable from "./components/SchoolTable";
import SchoolPagination from "./components/SchoolPagination";
import SchoolDetailModal from "./components/SchoolDetailModal";
import DeleteSchoolConfirmModal from "./components/DeleteSchoolConfirmModal";

// ======================================================
// Schools — หน้าจัดการโรงเรียน (Module 9.2, Mockup หน้า 1)
// - การ์ดสรุป: ทั้งหมด / เปิดใช้งาน / ปิดใช้งาน (นับทั้งระบบจาก stats ของ API)
// - ค้นหา + แท็บสถานะอยู่บนหัวตาราง, เลขหน้าแบบตัวเลข
// - เพิ่ม / แก้ไข ไปหน้าฟอร์มเต็ม (/admin/schools/new, /admin/schools/:id/edit)
// - คลิกชื่อโรงเรียนเพื่อดูรายละเอียด ห้องเรียน และสมาชิก (SchoolDetailModal เดิม)
// ปุ่มทุกปุ่มยังตามสิทธิ์ schools.create / schools.edit / schools.delete
// ======================================================

const PER_PAGE = 6;
const EMPTY_STATS = { total: 0, active: 0, inactive: 0 };

function Schools() {
  const navigate = useNavigate();
  const location = useLocation();
  const { hasPermission } = useAuthStore();
  const canCreateSchool = hasPermission("schools.create");
  const canEditSchool = hasPermission("schools.edit");
  const canDeleteSchool = hasPermission("schools.delete");

  const [schools, setSchools] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [page, setPage] = useUrlParam("page", 1);
  const [search, setSearch] = useUrlParam("q", "");
  const [statusFilter, setStatusFilter] = useUrlParam("status", "");
  const [searchInput, setSearchInput] = useState(search);

  const [detailSchool, setDetailSchool] = useState(null);
  const [deletingSchool, setDeletingSchool] = useState(null);
  const requestId = useRef(0);

  const fetchSchools = async () => {
    const id = ++requestId.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await adminService.getSchools({
        search: search.trim(),
        status: statusFilter,
        page,
        per_page: PER_PAGE,
      });
      if (id !== requestId.current) return;
      setSchools(data.schools || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
      setStats(data.stats || EMPTY_STATS);
    } catch {
      if (id === requestId.current) setError("ไม่สามารถโหลดรายชื่อโรงเรียนได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      if (id === requestId.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSchools();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter, search]);

  // พิมพ์ค้นหาแล้วรอ 300ms ค่อยยิง API
  useEffect(() => {
    if (searchInput === search) return undefined;
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const openDetail = async (school) => {
    setDetailSchool(school);
    try {
      const res = await adminService.getSchoolById(school.school_id);
      if (res?.school) setDetailSchool(res.school);
    } catch {
      // ใช้ข้อมูลจากแถวตารางไปก่อน
    }
  };

  const goEdit = (school) =>
    navigate(`/admin/schools/${school.school_id}/edit`, { state: { from: location.pathname + location.search } });

  const handleDeleted = (deletedId) => {
    if (detailSchool?.school_id === deletedId) setDetailSchool(null);
    // ลบแถวสุดท้ายของหน้า → ถอยกลับหนึ่งหน้า
    if (schools.length === 1 && page > 1) setPage(page - 1);
    else fetchSchools();
  };

  return (
    <div className="space-y-6">
      <nav aria-label="breadcrumb" className="text-xs text-[#6B7773]">
        <Link to="/admin/home" className="hover:text-[#004643]">หน้าหลัก</Link>
        <span className="mx-1.5">›</span>
        <span className="font-bold text-[#004643]">จัดการโรงเรียน</span>
      </nav>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#26332F]">จัดการโรงเรียน</h1>
          <p className="text-sm text-[#6B7773]">จัดการข้อมูลโรงเรียนและตรวจสอบสถานะการใช้งาน</p>
        </div>
        {canCreateSchool && (
          <Link
            to="/admin/schools/new"
            state={{ from: location.pathname + location.search }}
            className="inline-flex items-center justify-center rounded-xl bg-[#004643] px-5 py-3 text-sm font-bold text-white shadow-2xs transition hover:bg-[#00332f]"
          >
            + เพิ่มโรงเรียน
          </Link>
        )}
      </div>

      <SchoolStatCards stats={stats} />

      <div className="overflow-hidden rounded-[16px] border border-[#E5E9E7] bg-white shadow-2xs">
        <SchoolFilters
          search={searchInput}
          setSearch={setSearchInput}
          statusFilter={statusFilter}
          setStatusFilter={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        />

        <SchoolTable
          schools={schools}
          isLoading={isLoading}
          error={error}
          hasFilter={Boolean(search || statusFilter)}
          onRetry={fetchSchools}
          onOpenDetailModal={openDetail}
          onEdit={goEdit}
          onDelete={setDeletingSchool}
          canEditSchool={canEditSchool}
          canDeleteSchool={canDeleteSchool}
        />

        <SchoolPagination
          total={total}
          shown={schools.length}
          page={page}
          pages={pages}
          onPageChange={setPage}
        />
      </div>

      <SchoolDetailModal
        isOpen={Boolean(detailSchool)}
        onClose={() => setDetailSchool(null)}
        school={detailSchool}
        onOpenEdit={goEdit}
        canEditSchool={canEditSchool}
        onSchoolDataChanged={fetchSchools}
      />

      <DeleteSchoolConfirmModal
        isOpen={Boolean(deletingSchool)}
        onClose={() => setDeletingSchool(null)}
        school={deletingSchool}
        onSchoolDeleted={handleDeleted}
      />
    </div>
  );
}

export default Schools;
