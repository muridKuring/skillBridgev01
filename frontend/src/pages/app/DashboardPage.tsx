import ActivityLog from '../../components/dashboard/ActivityLog';
import HeroBanner from '../../components/dashboard/HeroBanner';
import OpportunityList from '../../components/dashboard/OpportunityList';
import StatsGrid from '../../components/dashboard/StatsGrid';
import WorkflowProgress from '../../components/dashboard/Workflowprogress';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/useAuth';
import { ACTIVITIES, OPPORTUNITIES, STATS, WORKFLOW } from '../../data/dashboardData';
import { usePendingApprovals } from '../../hooks/useApprovals';
import { getGreeting } from '../../lib/Greeting';

export default function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.fullName?.split(' ')[0] ?? 'Pengguna';
  const pending = usePendingApprovals();
  const stats = STATS.map((s) => (s.to === '/approval-center' ? { ...s, value: pending } : s));

  return (
    <DashboardLayout
      title={`Selamat ${getGreeting()}, ${firstName}!`}
      subtitle="From Digital Skills to Economic Opportunities."
    >
      <HeroBanner />
      <StatsGrid stats={stats} />
      <div className="grid gap-4 lg:grid-cols-2">
        <WorkflowProgress workflow={WORKFLOW} />
        <ActivityLog activities={ACTIVITIES} />
      </div>
      <OpportunityList items={OPPORTUNITIES} />
    </DashboardLayout>
  );
}