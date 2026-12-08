import {
  LuHouse as LuHome,
  LuBookOpen,
  LuClipboardList,
  LuTrendingUp,
  LuShield,
  LuShieldCheck,
  LuChartBar as LuBarChart3,
  LuUsers,
  LuBookMarked,
  LuSettings,
  LuLock,
  LuBuilding,
  LuFilePen,
  LuClipboardCheck,
  LuCirclePlus,
  LuCode,
  LuHistory,
} from "react-icons/lu";

/**
 * Navigation Configuration for Sidebar
 * Defines menu categories and items for each role:
 * - Guest
 * - Student
 * - Instructor
 * - Admin & Super Admin
 */

// 1. Guest Menu Configuration
export const getGuestMenu = () => [
  {
    title: "เมนูหลัก",
    items: [
      {
        label: "หน้าหลัก",
        path: "/",
        icon: LuHome,
        type: "link",
      },
      {
        label: "คอร์สเรียน",
        path: "/classrooms",
        icon: LuBookOpen,
        type: "link",
      },
    ],
  },
];

// 2. Student Menu Configuration
export const getStudentMenu = ({ isAdmin = false, isSuperAdmin = false } = {}) => {
  const sections = [
    {
      title: "เมนูหลัก",
      items: [
        {
          label: "แดชบอร์ดผู้เรียน",
          path: "/student/home",
          icon: LuHome,
          type: "link",
        },
      ],
    },
    {
      title: "คอร์สเรียน",
      items: [
        {
          label: "คอร์สเรียนทั้งหมด",
          path: "/classrooms",
          icon: LuBookOpen,
          type: "link",
        },
        {
          label: "คอร์สเรียนของฉัน",
          path: "/classrooms?view=mine",
          icon: LuBookMarked,
          type: "link",
        },
      ],
    },
    {
      title: "การเรียนรู้",
      hasDivider: true,
      items: [
        {
          label: "บันทึกการเรียนรู้",
          path: "/journals",
          icon: LuClipboardList,
          type: "link",
        },
        {
          label: "ผลการเรียนของฉัน",
          path: "/my-results",
          icon: LuTrendingUp,
          type: "link",
        },
      ],
    },
  ];

  if (isAdmin) {
    sections.push({
      title: "ผู้ดูแลระบบ",
      titleColor: "text-amber-700",
      isSpecialAdmin: true,
      items: [
        {
          label: "แดชบอร์ดผู้ดูแลระบบ",
          path: isSuperAdmin ? "/admin/home" : "/admin/dashboard",
          icon: LuShield,
          type: "adminShortcut",
        },
      ],
    });
  }

  return sections;
};

// 3. Instructor Menu Configuration
export const getInstructorMenu = ({ isAdmin = false, isSuperAdmin = false } = {}) => {
  const sections = [
    {
      title: "เมนูหลัก",
      items: [
        {
          label: "ภาพรวมการสอน",
          path: "/instructor/home",
          icon: LuBarChart3,
          type: "link",
        },
      ],
    },
    {
      title: "คอร์สเรียน",
      items: [
        {
          label: "คอร์สเรียนทั้งหมด",
          path: "/classrooms",
          icon: LuBookOpen,
          type: "link",
        },
        {
          label: "คอร์สเรียนของฉัน",
          path: "/classrooms?view=mine",
          icon: LuBookMarked,
          type: "link",
        },
        {
          label: "สร้างคอร์สใหม่",
          path: "/classrooms/new",
          icon: LuCirclePlus,
          type: "link",
        },
        {
          label: "คอร์สฉบับร่าง",
          path: "/classrooms?view=drafts",
          icon: LuFilePen,
          type: "link",
        },
      ],
    },
    {
      title: "การจัดการการเรียนรู้",
      hasDivider: true,
      items: [
        {
          label: "แบบฝึกหัด",
          path: "/instructor/exercises",
          icon: LuCode,
          type: "link",
        },
        {
          label: "แบบทดสอบ",
          path: "/instructor/quizzes",
          icon: LuClipboardList,
          type: "link",
        },
        {
          label: "ผลการทดสอบ",
          path: "/instructor/quiz-results",
          icon: LuBarChart3,
          type: "link",
        },
      ],
    },
  ];

  if (isAdmin) {
    sections.push({
      title: "ผู้ดูแลระบบ",
      titleColor: "text-amber-700",
      isSpecialAdmin: true,
      items: [
        {
          label: "แดชบอร์ดผู้ดูแลระบบ",
          path: isSuperAdmin ? "/admin/home" : "/admin/dashboard",
          icon: LuShield,
          type: "adminShortcut",
        },
      ],
    });
  }

  return sections;
};

// 4. Admin & Super Admin Menu Configuration
export const getAdminMenu = ({ isSuperAdmin = false } = {}) => {
  const userManagementItems = [
    {
      label: "ผู้ใช้งานทั้งหมด",
      path: "/admin/users",
      icon: LuUsers,
      type: "link",
    },
    {
      label: "จัดการโรงเรียน",
      path: "/admin/schools",
      icon: LuBuilding,
      type: "link",
      // ให้เมนูยัง active ตอนอยู่หน้าเพิ่ม/แก้ไขโรงเรียน (/admin/schools/new, /admin/schools/:id/edit)
      matchPrefix: true,
    },
  ];

  if (isSuperAdmin) {
    userManagementItems.push(
      {
        label: "เจ้าหน้าที่",
        path: "/admin/staff",
        icon: LuShieldCheck,
        type: "link",
      },
      {
        label: "สิทธิ์และบทบาท",
        path: "/admin/roles",
        icon: LuLock,
        type: "link",
      }
    );
  }

  // การจัดการระบบ: เฉพาะ Super Admin
  const systemItems = [];
  if (isSuperAdmin) {
    systemItems.push(
      {
        label: "Audit Log",
        path: "/admin/audit-logs",
        icon: LuHistory,
        type: "link",
      },
      {
        label: "ความปลอดภัยระบบ",
        path: "/admin/security",
        icon: LuShield,
        type: "link",
      },
      {
        label: "ตั้งค่าระบบ",
        path: "/admin/settings",
        icon: LuSettings,
        type: "link",
      }
    );
  }

  return [
    {
      title: "เมนูหลัก",
      items: [
        {
          label: isSuperAdmin ? "Super Admin Console" : "แดชบอร์ด",
          path: isSuperAdmin ? "/admin/home" : "/admin/dashboard",
          icon: LuHome,
          type: "link",
        },
      ],
    },
    {
      title: "การจัดการผู้ใช้งาน",
      items: userManagementItems,
    },
    {
      title: "คอร์สเรียน",
      items: [
        {
          label: "คอร์สเรียนทั้งหมด",
          path: "/admin/courses",
          altPath: "/classrooms",
          icon: LuBookOpen,
          type: "link",
        },
        {
          label: "คอร์สเรียนของฉัน",
          path: "/classrooms?view=mine",
          icon: LuBookMarked,
          type: "link",
        },
        {
          label: "สร้างคอร์สใหม่",
          path: "/classrooms/new",
          icon: LuCirclePlus,
          type: "link",
        },
        {
          label: "คอร์สฉบับร่าง",
          path: "/classrooms?view=drafts",
          icon: LuFilePen,
          type: "link",
        },
        {
          label: "ตรวจคอร์สก่อนเผยแพร่",
          path: "/classrooms?view=pending",
          icon: LuClipboardCheck,
          type: "link",
          // ตัวเลขคอร์สที่รอตรวจสอบ (Sidebar ใส่ค่าให้จาก usePendingCourseReviews)
          badgeKey: "pendingCourseReviews",
        },
      ],
    },
    {
      title: "การจัดการการเรียนรู้",
      items: [
        {
          label: "บทเรียนและตอนย่อย",
          path: "/admin/lessons",
          icon: LuBookMarked,
          type: "link",
        },
        {
          label: "แบบฝึกหัด",
          path: "/admin/exercises",
          icon: LuCode,
          type: "link",
        },
        {
          label: "แบบทดสอบ",
          path: "/admin/quizzes",
          icon: LuClipboardList,
          type: "link",
        },
        {
          label: "ผลการทดสอบ",
          path: "/admin/quiz-results",
          icon: LuBarChart3,
          type: "link",
        },
      ],
    },
    {
      title: "รายงาน",
      items: [
        {
          label: "รายงานและสถิติวิเคราะห์",
          path: "/admin/reports",
          icon: LuTrendingUp,
          type: "link",
        },
      ],
    },
    ...(systemItems.length ? [{ title: "การจัดการระบบ", items: systemItems }] : []),
  ];
};

/**
 * Resolves the navigation sections array based on the active role and privileges
 */
export const getNavSections = ({
  role,
  isAdmin = false,
  isSuperAdmin = false,
}) => {
  switch (role) {
    case "guest":
      return getGuestMenu();
    case "student":
      return getStudentMenu({ isAdmin, isSuperAdmin });
    case "instructor":
      return getInstructorMenu({ isAdmin, isSuperAdmin });
    case "admin":
      return getAdminMenu({ isSuperAdmin });
    default:
      return [];
  }
};
