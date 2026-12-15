import ActivityLog from '../../components/dashboard/ActivityLog';
import HeroBanner from '../../components/dashboard/HeroBanner';
import OpportunityList from '../../components/dashboard/OpportunityList';
import StatsGrid from '../../components/dashboard/StatsGrid';
import WorkflowProgress from '../../components/dashboard/WorkflowProgress';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/useAuth';
import { ACTIVITIES, OPPORTUNITIES, PENDING_APPROVALS, STATS, WORKFLOW } from '../../data/dashboardData';
import { getGreeting } from '../../lib/greeting';

export default function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.fullName?.split(' ')[0] ?? 'Pengguna';

  return (
    <DashboardLayout
      title={`Selamat ${getGreeting()}, ${firstName}!`}
      subtitle="From Digital Skills to Economic Opportunities."
      pendingApprovals={PENDING_APPROVALS}
    >
      <HeroBanner />
      <StatsGrid stats={STATS} />
      <div className="grid gap-4 lg:grid-cols-2">
        <WorkflowProgress workflow={WORKFLOW} />
        <ActivityLog activities={ACTIVITIES} />
      </div>
      <OpportunityList items={OPPORTUNITIES} />
    </DashboardLayout>
  );
}