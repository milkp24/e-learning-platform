import StatCard from "./StatCard";
import ActivityChart from "./ActivityChart";

/**
 * AccountOverviewSection Component
 * Domain 4: ภาพรวมสถานะการใช้งานและการต่ออายุบัญชี (Account Status & Renewal)
 *
 * Rule: 1 Chart = 1 Domain = 1 Topic
 * Summary:
 * - Active Accounts (บัญชีที่ใช้งานอยู่)
 * - Inactive Accounts (บัญชีที่ระงับ/ไม่ใช้งาน)
 * - New Accounts (บัญชีใหม่ 7 วัน)
 * - Active ratio (สัดส่วนบัญชีที่ใช้งานได้)
 *
 * Visual Components:
 * - ActivityChart: Daily active accounts trend
 */
function AccountOverviewSection({ stats }) {
  const total = stats.totalUsers || 0;
  const activePct = total > 0 ? `${((stats.activeAccounts / total) * 100).toFixed(1)}%` : "0%";
  return (
    <section className="space-y-4">
      {/* Domain Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-[#E5E9E7] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#26332F]" />
            <h2 className="text-lg sm:text-xl font-black text-[#26332F] tracking-tight">
              สถิติสถานะบัญชีผู้ใช้
            </h2>
          </div>
          <p className="text-xs text-[#6B7773] mt-0.5 ml-4.5">
            ภาพรวมสถานะการใช้งานและความเคลื่อนไหวของบัญชีผู้ใช้
          </p>
        </div>
        <span className="text-xs font-semibold text-[#26332F] bg-[#26332F]/10 border border-[#26332F]/20 px-2.5 py-1 rounded-full self-start sm:self-auto ml-4.5 sm:ml-0">
          สถานะบัญชีผู้ใช้งาน
        </span>
      </div>

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="บัญชีที่ใช้งานได้"
          value={stats.activeAccounts}
          subtitle="บัญชีที่เข้าสู่ระบบได้ปกติ"
          domain="darkJade"
          iconType="check"
        />
        <StatCard
          title="บัญชีที่ถูกระงับ"
          value={stats.inactiveAccounts}
          subtitle="บัญชีที่ระงับหรือปิดใช้งาน"
          domain="red"
          iconType="alert"
        />
        <StatCard
          title="บัญชีใหม่"
          value={stats.newUsers ?? 0}
          subtitle="สมัครหรือสร้างใน 7 วันที่ผ่านมา"
          domain="teal"
          iconType="users"
        />
        <StatCard
          title="สัดส่วนบัญชีใช้งานได้"
          value={activePct}
          subtitle={`จากบัญชีทั้งหมด ${(stats.totalUsers || 0).toLocaleString()} บัญชี`}
          domain="jade"
          iconType="shield"
        />
      </div>

      {/* กราฟบัญชีที่ใช้งานจริงรายวัน (ระบบอายุบัญชียังไม่มี จึงไม่แสดงส่วนนั้น) */}
      <ActivityChart dailyActivity={stats?.dailyActivity} />
      <p className="text-xs text-[#6B7773]">
        สถานะบัญชีอ้างอิงจากสถานะผู้ใช้ปัจจุบันในระบบ (ใช้งานได้ / ระงับหรือปิดใช้งาน)
      </p>
    </section>
  );
}

export default AccountOverviewSection;
